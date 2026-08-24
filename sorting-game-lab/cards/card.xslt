<?xml version="1.0" encoding="UTF-8"?>
<!--
  card.xslt — how to render ONE Cockatrice <card>.

  This is a module, not a standalone stylesheet: it declares no <xsl:template match="/">
  and produces no document on its own. `collection.xslt` pulls it in with <xsl:include>
  and drives it. Keeping the single-card knowledge here means the tile markup, the mana
  parser and the colour classification exist once, and the comparison view cannot drift
  from the single-collection view.

  XSLT 1.0 on purpose. That is what Chrome, Firefox and Edge implement natively via the
  <?xml-stylesheet?> processing instruction; 2.0/3.0 would need Saxon and a build step,
  which defeats the point of being able to just open the file. The cost is real and shows
  up below: no regex, no xsl:function, no sequence types, so string work is done with
  recursive named templates.

  Modes offered to callers:
    mode="tile"   a card-shaped block — for reading and eyeballing
    mode="row"    one <tr> — for dense comparison
  Named templates offered:
    colour-class  colour bucket as a CSS class token
    mana-symbols  "3UB" -> a run of <span class="pip pip-*">
    group-label   human name of the colour group
    sum-text-len  total <text> length over a node-set (recursive; see the note there)
-->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">

  <!-- ============================================================ colour bucket -->
  <!--
    The eight buckets MTG prints in, which are also the buckets the collector numbers
    are assigned within. Lands are separated from other colourless cards because they
    sort last and read differently on a shelf.
  -->
  <xsl:template name="colour-class">
    <xsl:param name="colors"/>
    <xsl:param name="maintype"/>
    <xsl:choose>
      <xsl:when test="$colors = 'W'">w</xsl:when>
      <xsl:when test="$colors = 'U'">u</xsl:when>
      <xsl:when test="$colors = 'B'">b</xsl:when>
      <xsl:when test="$colors = 'R'">r</xsl:when>
      <xsl:when test="$colors = 'G'">g</xsl:when>
      <xsl:when test="string-length($colors) &gt; 1">multi</xsl:when>
      <xsl:when test="$maintype = 'Land'">land</xsl:when>
      <xsl:otherwise>colorless</xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <xsl:template name="group-label">
    <xsl:param name="colors"/>
    <xsl:param name="maintype"/>
    <xsl:choose>
      <xsl:when test="$colors = 'W'">White</xsl:when>
      <xsl:when test="$colors = 'U'">Blue</xsl:when>
      <xsl:when test="$colors = 'B'">Black</xsl:when>
      <xsl:when test="$colors = 'R'">Red</xsl:when>
      <xsl:when test="$colors = 'G'">Green</xsl:when>
      <xsl:when test="string-length($colors) &gt; 1">Multicolour</xsl:when>
      <xsl:when test="$maintype = 'Land'">Land</xsl:when>
      <xsl:otherwise>Artifact</xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <!-- ============================================================ mana cost -->
  <!--
    "3UB" -> [3][U][B]. Peels one symbol per recursion. Digits are greedy so "12" is one
    pip rather than two, which matters the moment a cost reaches double figures.

    A regex would be one line. XSLT 1.0 has none, so this is the honest way; the
    alternative (translate + string surgery) is shorter and wrong on multi-digit costs.
  -->
  <xsl:template name="mana-symbols">
    <xsl:param name="cost"/>
    <xsl:if test="string-length($cost) &gt; 0">
      <xsl:variable name="head" select="substring($cost, 1, 1)"/>
      <xsl:choose>
        <!-- Braces are delimiters, not symbols. Two sources of this data disagree on
             notation: the Spiral Chaos corpus writes bare costs ("3GW") while one of
             the generated sets writes braced ones ("{3}{G}{W}"). Rendering them as
             pips produced a row of empty circles around every real symbol. -->
        <xsl:when test="$head = '{' or $head = '}'">
          <xsl:call-template name="mana-symbols">
            <xsl:with-param name="cost" select="substring($cost, 2)"/>
          </xsl:call-template>
        </xsl:when>
        <xsl:when test="contains('0123456789', $head)">
          <!-- consume the whole numeral -->
          <xsl:call-template name="mana-number">
            <xsl:with-param name="cost" select="$cost"/>
            <xsl:with-param name="taken" select="''"/>
          </xsl:call-template>
        </xsl:when>
        <xsl:otherwise>
          <span class="pip pip-{translate($head, 'WUBRGCXSP', 'wubrgcxsp')}">
            <xsl:value-of select="$head"/>
          </span>
          <xsl:call-template name="mana-symbols">
            <xsl:with-param name="cost" select="substring($cost, 2)"/>
          </xsl:call-template>
        </xsl:otherwise>
      </xsl:choose>
    </xsl:if>
  </xsl:template>

  <!-- Greedily accumulate leading digits, then hand the tail back to mana-symbols. -->
  <xsl:template name="mana-number">
    <xsl:param name="cost"/>
    <xsl:param name="taken"/>
    <xsl:variable name="head" select="substring($cost, 1, 1)"/>
    <xsl:choose>
      <xsl:when test="string-length($cost) &gt; 0 and contains('0123456789', $head)">
        <xsl:call-template name="mana-number">
          <xsl:with-param name="cost" select="substring($cost, 2)"/>
          <xsl:with-param name="taken" select="concat($taken, $head)"/>
        </xsl:call-template>
      </xsl:when>
      <xsl:otherwise>
        <span class="pip pip-generic"><xsl:value-of select="$taken"/></span>
        <xsl:call-template name="mana-symbols">
          <xsl:with-param name="cost" select="$cost"/>
        </xsl:call-template>
      </xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <!-- ============================================================ text volume -->
  <!--
    Total <text> length across a node-set. This is the measurement that separated the two
    generated sets (one wrote ~44% more rules text for the same 24 cards), so it is worth
    having in the view rather than only in a script.

    sum() cannot do this: it coerces each node to a number, and rules text is not numeric.
    XSLT 1.0 has no fold, so recursion over a positional slice is the available shape.
  -->
  <xsl:template name="sum-field-len">
    <xsl:param name="nodes"/>
    <xsl:param name="field" select="'text'"/>
    <xsl:param name="i" select="1"/>
    <xsl:param name="acc" select="0"/>
    <xsl:choose>
      <xsl:when test="$i &gt; count($nodes)">
        <xsl:value-of select="$acc"/>
      </xsl:when>
      <xsl:otherwise>
        <xsl:call-template name="sum-field-len">
          <xsl:with-param name="nodes" select="$nodes"/>
          <xsl:with-param name="field" select="$field"/>
          <xsl:with-param name="i" select="$i + 1"/>
          <!-- *[name()=$field] rather than a literal step: the field is chosen by the
               caller, and XSLT 1.0 has no way to evaluate a path built as a string. -->
          <xsl:with-param name="acc"
                          select="$acc + string-length($nodes[position() = $i]/*[name() = $field])"/>
        </xsl:call-template>
      </xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <!-- ============================================================ tile -->
  <xsl:template match="card" mode="tile">
    <xsl:variable name="cls">
      <xsl:call-template name="colour-class">
        <xsl:with-param name="colors" select="prop/colors"/>
        <xsl:with-param name="maintype" select="prop/maintype"/>
      </xsl:call-template>
    </xsl:variable>

    <div class="card c-{$cls}">
      <div class="card-head">
        <span class="card-name"><xsl:value-of select="name"/></span>
        <span class="card-cost">
          <xsl:call-template name="mana-symbols">
            <xsl:with-param name="cost" select="prop/manacost"/>
          </xsl:call-template>
        </span>
      </div>

      <div class="card-type">
        <!-- The corpus leaves a trailing space on many type lines; normalize-space
             hides that without editing the data. -->
        <xsl:value-of select="normalize-space(prop/type)"/>
      </div>

      <div class="card-text"><xsl:value-of select="text"/></div>

      <div class="card-foot">
        <span class="rarity r-{translate(set/@rarity, ' ', '-')}">
          <xsl:value-of select="set/@rarity"/>
        </span>
        <span class="num">#<xsl:value-of select="set/@num"/></span>
        <!--
          Power/toughness sits in two different places depending on who wrote the file.
          The Spiral Chaos corpus and Cockatrice's own schema put <pt> INSIDE <prop>;
          the generated Rats decks put it as a sibling of <prop>, just before <set>.
          Reading only prop/pt silently dropped P/T from every creature in those decks —
          silently, because a missing xsl:if is not an error. Accept both.
        -->
        <xsl:variable name="pt" select="normalize-space(concat(prop/pt, pt))"/>
        <xsl:if test="$pt != ''">
          <span class="pt"><xsl:value-of select="$pt"/></span>
        </xsl:if>
      </div>
    </div>
  </xsl:template>

  <!-- ============================================================ row -->
  <xsl:template match="card" mode="row">
    <xsl:variable name="cls">
      <xsl:call-template name="colour-class">
        <xsl:with-param name="colors" select="prop/colors"/>
        <xsl:with-param name="maintype" select="prop/maintype"/>
      </xsl:call-template>
    </xsl:variable>
    <tr class="c-{$cls}">
      <td class="num"><xsl:value-of select="set/@num"/></td>
      <td class="swatch"><span class="dot"/></td>
      <td class="nm"><xsl:value-of select="name"/></td>
      <td class="cost">
        <xsl:call-template name="mana-symbols">
          <xsl:with-param name="cost" select="prop/manacost"/>
        </xsl:call-template>
      </td>
      <td class="ty"><xsl:value-of select="normalize-space(prop/maintype)"/></td>
      <td class="pt"><xsl:value-of select="normalize-space(concat(prop/pt, pt))"/></td>
      <td class="ra"><xsl:value-of select="set/@rarity"/></td>
      <td class="len"><xsl:value-of select="string-length(text)"/></td>
    </tr>
  </xsl:template>

</xsl:stylesheet>
