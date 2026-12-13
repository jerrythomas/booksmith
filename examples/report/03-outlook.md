# Outlook

Against other ports of its size, Calder is strong on depth and safety and weak on rail
(@fig:scores). Each quay's traffic, side by side (@fig:by-quay), shows why the east pier comes
first in the plans (@tbl:plans), after the busy summer seen in @fig:passengers.

```chart {#fig:scores}
{ "caption": "Port scores out of five", "x": "axis", "y": "score", "color": "port",
  "data": [{ "axis": "Depth", "score": 5, "port": "Calder" }, { "axis": "Cranes", "score": 3, "port": "Calder" },
           { "axis": "Rail", "score": 2, "port": "Calder" }, { "axis": "Storage", "score": 4, "port": "Calder" },
           { "axis": "Safety", "score": 5, "port": "Calder" }],
  "geoms": [{ "type": "radar", "options": { "axes": ["Depth", "Cranes", "Rail", "Storage", "Safety"] } }] }
```

```chart {#fig:by-quay}
{ "caption": "Ships by quay, January to June", "data": "data/regions.csv",
  "x": "month", "y": "ships", "facet": { "by": "region", "cols": 3 }, "geoms": [{ "type": "bar" }] }
```

Table: Plans for next year {#tbl:plans}

| Project | Quay | Cost (m) |
| ------- | ---- | -------: |
| Second crane | East pier | 12 |
| Rail spur | North quay | 30 |
| Dredging | Shallow berth | 8 |
