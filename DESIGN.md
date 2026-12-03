# Folio — personal investment workspace

## References inspected, 2026-12-03

User-supplied gallery: https://ref.theseeker.io/search?q=portfolio&category=dashboard

- https://ref.theseeker.io/en/r/7854 — inspected screenshot: compact dark sidebar; five quote cards; allocation beside an area chart; transactions and insights below. The gallery analysis names #111816 background, #1A2321 surfaces and #14B8A6 teal. These are the gallery's interpretation, not verified original CSS.
- https://ref.theseeker.io/en/r/10421 — inspected screenshot: light three-column investing workspace; asset-class summary, benchmark chart and holdings table. Adopt the relationship between chart, allocation and holdings, not the light palette.
- https://ref.theseeker.io/en/r/14015 — inspected loaded screenshot: charcoal dashboard, four restrained metric cards, chart + allocation row, full-width holdings table. Muted secondary numbers and compact rows.

## Proposed implementation, not extracted original tokens

Use charcoal #101214, panel #171A1D, elevated panel #1D2125, border #2B3035, near-white #EDF1F2, secondary text #A0A8AE. Mint #B9F475 is reserved for the selected navigation, main chart and primary actions. Green #73D9AB and coral #F38E8E show signed changes. Stock symbols use blue, crypto amber, allocation cyan/violet. No decorative illustration is needed.

Desktop shell: 208px fixed sidebar, 64px utility header, horizontal market ticker. Content uses a 12-column grid, 20px gutters, 24–32px outer padding. Overview uses four compact metrics, an 8/4 chart/allocation row and an 8/4 watchlist/market-brief row. Open an asset in a 410px right drawer rather than routing away from its table.

Main content text 16px; controls and table values 14px; secondary source metadata 12–13px. Numeric values use tabular figures. Headings 24–30px, key balance 32px. Chart grid and borders are low-contrast, text remains readable. Components use 10–14px corners and no broad shadows.

## Product structure

Overview, watchlist, portfolio, arbitrage, investment journal, and data/settings are independent views. Existing spot records, options, farming pairs and notes retain their original storage fields. The old frontend remains at legacy.html for full access to specialized records, but the new main experience does not load its layout/styles/scripts.

No sample balances, invented transactions or synthetic price lines. The main chart is explicitly a market benchmark until real portfolio history exists. Allocation is holdings value when priced holdings exist; otherwise it is explicitly watchlist counts. Every source displays observation time, failed and stale states. External research references are not trading recommendations.

## Responsive proposal

Below 1100px collapse navigation to an icon rail and stack the secondary column. Below 720px use a compact top bar and fixed bottom navigation, two-column metrics, a full-width chart, horizontally scrollable real tables and a full-screen asset drawer. Mobile layout is an implementation choice; reference mobile behavior was not established.
