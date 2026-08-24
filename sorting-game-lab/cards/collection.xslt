<?xml version="1.0" encoding="UTF-8"?>
<!--
  collection.xslt — render a whole Cockatrice card database, or several side by side.

  Pairs with card.xslt, which owns everything about a single <card>. This file owns
  everything about a *set of* cards: ordering, summary statistics, and the comparison
  layout. Include, not import: there is nothing here overriding card.xslt, so the flat
  precedence of <xsl:include> is the honest declaration.

  TWO ENTRY POINTS
  ================
  1. A card database directly. Put this at the top of any generated .xml:

         <?xml-stylesheet type="text/xsl" href="../../../cards/collection.xslt"?>

     and open it in a browser. One column, that set only.

  2. A comparison manifest, which is how you get two sets side by side:

         <?xml version="1.0" encoding="UTF-8"?>
         <?xml-stylesheet type="text/xsl" href="../../../cards/collection.xslt"?>
         <comparison title="Haiku vs Sonnet">
           <source label="Haiku"  href="haiku-24.xml"/>
           <source label="Sonnet" href="sonnet-24.xml"/>
         </comparison>

     Any number of <source> elements; the columns just get narrower.

  THE document() BASE-URI TRAP
  ================
  document(@href) with ONE argument resolves relative to the STYLESHEET, not to the
  document the href was read from — so a manifest sitting beside its data would look for
  the data next to this file and silently produce nothing. The second argument fixes the
  base URI to the context node's document. Hence document(@href, .) everywhere below.
  This is the single most common way a working XSLT comparison view comes out empty.

  Browsers will not run this over file:// (the XML, the stylesheet and every document()
  target are cross-origin to each other there). Serve the musing folder with
  utils/python/serve_prototype.py, passing sorting-game-lab as its root; the exact
  command line is in the compare.xml manifest, which can spell out the flag because it
  keeps it in an element rather than a comment.

  (An XML comment may not contain a double hyphen at all — not in a separator rule, not
  in a command-line flag. That is why this paragraph is worded around it.)

  XSLT 1.0, because that is what browsers implement natively.
-->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:include href="card.xslt"/>

  <xsl:output method="html" indent="no" encoding="UTF-8"/>

  <!-- ================================================================ entry: manifest -->
  <xsl:template match="/comparison">
    <html>
      <head>
        <title>
          <xsl:choose>
            <xsl:when test="@title"><xsl:value-of select="@title"/></xsl:when>
            <xsl:otherwise>Card set comparison</xsl:otherwise>
          </xsl:choose>
        </title>
        <xsl:call-template name="page-style"/>
      </head>
      <body>
        <h1>
          <xsl:choose>
            <xsl:when test="@title"><xsl:value-of select="@title"/></xsl:when>
            <xsl:otherwise>Card set comparison</xsl:otherwise>
          </xsl:choose>
        </h1>

        <input type="checkbox" id="dense" class="toggle"/>
        <label for="dense" class="toggle-label">compact table</label>

        <div class="columns cols-{count(source)}">
          <xsl:for-each select="source">
            <div class="column">
              <!-- The base-URI trap: the second argument is load-bearing. -->
              <xsl:variable name="doc" select="document(@href, .)"/>
              <xsl:choose>
                <xsl:when test="$doc/cockatrice_carddatabase">
                  <xsl:apply-templates select="$doc/cockatrice_carddatabase"
                                       mode="panel">
                    <xsl:with-param name="label" select="@label"/>
                    <xsl:with-param name="href" select="@href"/>
                  </xsl:apply-templates>
                </xsl:when>
                <xsl:otherwise>
                  <div class="missing">
                    <strong>Could not load <xsl:value-of select="@href"/></strong>
                    <p>
                      Either the file is not beside the manifest, or the page is being
                      served from file:// — see the header comment in collection.xslt.
                    </p>
                  </div>
                </xsl:otherwise>
              </xsl:choose>
            </div>
          </xsl:for-each>
        </div>
      </body>
    </html>
  </xsl:template>

  <!-- ================================================================ entry: one set -->
  <xsl:template match="/cockatrice_carddatabase">
    <html>
      <head>
        <title><xsl:value-of select="sets/set/longname"/></title>
        <xsl:call-template name="page-style"/>
      </head>
      <body>
        <h1><xsl:value-of select="sets/set/longname"/></h1>
        <input type="checkbox" id="dense" class="toggle"/>
        <label for="dense" class="toggle-label">compact table</label>
        <div class="columns cols-1">
          <div class="column">
            <xsl:apply-templates select="." mode="panel">
              <xsl:with-param name="label" select="sets/set/name"/>
              <xsl:with-param name="href" select="''"/>
            </xsl:apply-templates>
          </div>
        </div>
      </body>
    </html>
  </xsl:template>

  <!-- ================================================================ one panel -->
  <xsl:template match="cockatrice_carddatabase" mode="panel">
    <xsl:param name="label"/>
    <xsl:param name="href"/>
    <xsl:variable name="cards" select="cards/card"/>

    <div class="panel">
      <div class="panel-head">
        <h2>
          <xsl:choose>
            <xsl:when test="$label != ''"><xsl:value-of select="$label"/></xsl:when>
            <xsl:otherwise><xsl:value-of select="sets/set/name"/></xsl:otherwise>
          </xsl:choose>
        </h2>
        <div class="sub">
          <code><xsl:value-of select="sets/set/name"/></code>
          <xsl:text> — </xsl:text>
          <xsl:value-of select="sets/set/longname"/>
          <xsl:if test="$href != ''">
            <xsl:text> · </xsl:text><code><xsl:value-of select="$href"/></code>
          </xsl:if>
        </div>
      </div>

      <xsl:call-template name="summary">
        <xsl:with-param name="cards" select="$cards"/>
      </xsl:call-template>

      <!-- Tiles. Sorted by collector number, which already encodes the colour-group
           order (W, U, B, R, G, multi, artifact, land) — so numeric sort on @num is
           the whole ordering rule, and no grouping logic is needed here. -->
      <div class="tiles">
        <xsl:apply-templates select="$cards" mode="tile">
          <xsl:sort select="set/@num" data-type="number"/>
        </xsl:apply-templates>
      </div>

      <table class="dense-table">
        <thead>
          <tr>
            <th>#</th><th/><th>Name</th><th>Cost</th>
            <th>Type</th><th>P/T</th><th>Rarity</th><th>Text</th>
          </tr>
        </thead>
        <tbody>
          <xsl:apply-templates select="$cards" mode="row">
            <xsl:sort select="set/@num" data-type="number"/>
          </xsl:apply-templates>
        </tbody>
      </table>
    </div>
  </xsl:template>

  <!-- ================================================================ summary -->
  <xsl:template name="summary">
    <xsl:param name="cards"/>

    <xsl:variable name="n" select="count($cards)"/>
    <xsl:variable name="textlen">
      <xsl:call-template name="sum-field-len">
        <xsl:with-param name="nodes" select="$cards"/>
        <xsl:with-param name="field" select="'text'"/>
      </xsl:call-template>
    </xsl:variable>
    <xsl:variable name="namelen">
      <xsl:call-template name="sum-field-len">
        <xsl:with-param name="nodes" select="$cards"/>
        <xsl:with-param name="field" select="'name'"/>
      </xsl:call-template>
    </xsl:variable>

    <div class="summary">
      <div class="stat">
        <span class="k">cards</span><span class="v"><xsl:value-of select="$n"/></span>
      </div>
      <div class="stat">
        <span class="k">rules text</span>
        <span class="v"><xsl:value-of select="$textlen"/></span>
        <span class="u">chars</span>
      </div>
      <div class="stat">
        <span class="k">mean text</span>
        <span class="v">
          <xsl:value-of select="round($textlen div $n)"/>
        </span>
        <span class="u">chars/card</span>
      </div>
      <div class="stat">
        <span class="k">mean name</span>
        <span class="v">
          <xsl:value-of select="round(($namelen div $n) * 10) div 10"/>
        </span>
        <span class="u">chars</span>
      </div>
    </div>

    <!-- Colour spread. Bars are inline-styled percentages: no measurement available in
         XSLT, so the width is computed straight from the counts. -->
    <div class="bars">
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'White'"/>
        <xsl:with-param name="cls" select="'w'"/>
        <xsl:with-param name="k" select="count($cards[prop/colors = 'W'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Blue'"/>
        <xsl:with-param name="cls" select="'u'"/>
        <xsl:with-param name="k" select="count($cards[prop/colors = 'U'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Black'"/>
        <xsl:with-param name="cls" select="'b'"/>
        <xsl:with-param name="k" select="count($cards[prop/colors = 'B'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Red'"/>
        <xsl:with-param name="cls" select="'r'"/>
        <xsl:with-param name="k" select="count($cards[prop/colors = 'R'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Green'"/>
        <xsl:with-param name="cls" select="'g'"/>
        <xsl:with-param name="k" select="count($cards[prop/colors = 'G'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Multi'"/>
        <xsl:with-param name="cls" select="'multi'"/>
        <xsl:with-param name="k"
                        select="count($cards[string-length(prop/colors) &gt; 1])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Artifact'"/>
        <xsl:with-param name="cls" select="'colorless'"/>
        <xsl:with-param name="k"
                        select="count($cards[string-length(prop/colors) = 0
                                             and prop/maintype != 'Land'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'Land'"/>
        <xsl:with-param name="cls" select="'land'"/>
        <xsl:with-param name="k"
                        select="count($cards[string-length(prop/colors) = 0
                                             and prop/maintype = 'Land'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
    </div>

    <div class="bars rarities">
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'common'"/>
        <xsl:with-param name="cls" select="'ra'"/>
        <xsl:with-param name="k" select="count($cards[set/@rarity = 'common'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'uncommon'"/>
        <xsl:with-param name="cls" select="'ra'"/>
        <xsl:with-param name="k" select="count($cards[set/@rarity = 'uncommon'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'rare'"/>
        <xsl:with-param name="cls" select="'ra'"/>
        <xsl:with-param name="k" select="count($cards[set/@rarity = 'rare'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'mythic rare'"/>
        <xsl:with-param name="cls" select="'ra'"/>
        <xsl:with-param name="k" select="count($cards[set/@rarity = 'mythic rare'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
      <xsl:call-template name="bar">
        <xsl:with-param name="label" select="'basic land'"/>
        <xsl:with-param name="cls" select="'ra'"/>
        <xsl:with-param name="k" select="count($cards[set/@rarity = 'basic land'])"/>
        <xsl:with-param name="n" select="$n"/>
      </xsl:call-template>
    </div>
  </xsl:template>

  <xsl:template name="bar">
    <xsl:param name="label"/>
    <xsl:param name="cls"/>
    <xsl:param name="k"/>
    <xsl:param name="n"/>
    <div class="bar-row">
      <span class="bar-label"><xsl:value-of select="$label"/></span>
      <span class="bar-track">
        <span class="bar-fill f-{$cls}"
              style="width:{round(($k div $n) * 1000) div 10}%"/>
      </span>
      <span class="bar-k"><xsl:value-of select="$k"/></span>
    </div>
  </xsl:template>

  <!-- ================================================================ style -->
  <xsl:template name="page-style">
    <style>
      :root {
        --bg:#14161a; --panel:#1c1f26; --line:#2b3039; --ink:#e6e8ec; --dim:#98a0ad;
        --w:#f2ead6; --u:#8fc3e8; --b:#9a8fa8; --r:#e8998f; --g:#93c9a3;
        --multi:#e0c56a; --colorless:#b8bfc9; --land:#c0a98c;
      }
      * { box-sizing:border-box; }
      body {
        margin:0; padding:24px; background:var(--bg); color:var(--ink);
        font:14px/1.5 ui-sans-serif,system-ui,"Segoe UI",sans-serif;
      }
      h1 { font-size:20px; margin:0 0 16px; font-weight:600; }
      h2 { font-size:16px; margin:0; font-weight:600; }
      code { font-family:ui-monospace,Consolas,monospace; font-size:12px; color:var(--dim); }

      .toggle { position:absolute; opacity:0; pointer-events:none; }
      .toggle-label {
        display:inline-block; margin-bottom:16px; padding:4px 10px; cursor:pointer;
        border:1px solid var(--line); border-radius:6px; color:var(--dim); font-size:12px;
      }
      .toggle:checked ~ .toggle-label { color:var(--ink); border-color:var(--dim); }

      .columns { display:grid; gap:20px; align-items:start; }
      .cols-1 { grid-template-columns:1fr; }
      .cols-2 { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .cols-3 { grid-template-columns:repeat(3,minmax(0,1fr)); }
      .cols-4 { grid-template-columns:repeat(4,minmax(0,1fr)); }
      @media (max-width:900px) { .columns { grid-template-columns:1fr; } }

      .panel {
        background:var(--panel); border:1px solid var(--line);
        border-radius:10px; padding:16px;
      }
      .panel-head { border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:12px; }
      .sub { margin-top:4px; font-size:12px; color:var(--dim); }
      .missing { padding:16px; border:1px dashed var(--line); border-radius:10px; color:var(--dim); }

      .summary { display:flex; flex-wrap:wrap; gap:16px; margin-bottom:14px; }
      .stat { display:flex; align-items:baseline; gap:6px; }
      .stat .k { font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--dim); }
      .stat .v { font-size:18px; font-weight:600; font-variant-numeric:tabular-nums; }
      .stat .u { font-size:11px; color:var(--dim); }

      .bars { margin-bottom:12px; }
      .rarities { opacity:.85; }
      .bar-row { display:grid; grid-template-columns:76px 1fr 28px; gap:8px; align-items:center; margin:2px 0; }
      .bar-label { font-size:11px; color:var(--dim); }
      .bar-track { height:8px; background:#000; border-radius:4px; overflow:hidden; }
      .bar-fill { display:block; height:100%; background:var(--dim); }
      .bar-k { font-size:11px; text-align:right; font-variant-numeric:tabular-nums; color:var(--dim); }
      .f-w{background:var(--w)} .f-u{background:var(--u)} .f-b{background:var(--b)}
      .f-r{background:var(--r)} .f-g{background:var(--g)} .f-multi{background:var(--multi)}
      .f-colorless{background:var(--colorless)} .f-land{background:var(--land)}

      .tiles { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:10px; }
      .card {
        border:1px solid var(--line); border-left:4px solid var(--dim);
        border-radius:8px; padding:10px; background:#171a20; min-height:150px;
        display:flex; flex-direction:column;
      }
      .card-head { display:flex; justify-content:space-between; gap:8px; align-items:baseline; }
      .card-name { font-weight:600; font-size:13px; }
      .card-type { font-size:11px; color:var(--dim); margin:4px 0 6px; }
      .card-text { font-size:11.5px; white-space:pre-wrap; flex:1; color:#cfd4dc; }
      .card-foot {
        display:flex; gap:8px; align-items:center; margin-top:8px;
        font-size:10px; color:var(--dim); text-transform:uppercase; letter-spacing:.05em;
      }
      .card-foot .pt { margin-left:auto; font-size:12px; font-weight:600; color:var(--ink); text-transform:none; }

      .c-w{border-left-color:var(--w)} .c-u{border-left-color:var(--u)}
      .c-b{border-left-color:var(--b)} .c-r{border-left-color:var(--r)}
      .c-g{border-left-color:var(--g)} .c-multi{border-left-color:var(--multi)}
      .c-colorless{border-left-color:var(--colorless)} .c-land{border-left-color:var(--land)}

      .pip {
        display:inline-block; min-width:15px; height:15px; line-height:15px;
        text-align:center; border-radius:50%; background:#2b3039; color:var(--ink);
        font-size:10px; font-weight:600; margin-left:2px; padding:0 3px;
      }
      .pip-w{background:var(--w);color:#20222a} .pip-u{background:var(--u);color:#20222a}
      .pip-b{background:var(--b);color:#20222a} .pip-r{background:var(--r);color:#20222a}
      .pip-g{background:var(--g);color:#20222a} .pip-generic{background:#3a4049}

      .dense-table { display:none; width:100%; border-collapse:collapse; font-size:12px; }
      .dense-table th {
        text-align:left; font-size:10px; text-transform:uppercase; letter-spacing:.06em;
        color:var(--dim); border-bottom:1px solid var(--line); padding:4px 6px; font-weight:500;
      }
      .dense-table td { padding:3px 6px; border-bottom:1px solid #23272f; }
      .dense-table .num, .dense-table .len { text-align:right; color:var(--dim); font-variant-numeric:tabular-nums; }
      .dense-table .swatch { width:14px; }
      .dense-table .dot { display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--dim); }
      .c-w .dot{background:var(--w)} .c-u .dot{background:var(--u)} .c-b .dot{background:var(--b)}
      .c-r .dot{background:var(--r)} .c-g .dot{background:var(--g)} .c-multi .dot{background:var(--multi)}
      .c-colorless .dot{background:var(--colorless)} .c-land .dot{background:var(--land)}

      .toggle:checked ~ .columns .tiles { display:none; }
      .toggle:checked ~ .columns .dense-table { display:table; }
    </style>
  </xsl:template>

</xsl:stylesheet>
