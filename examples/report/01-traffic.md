# Traffic

Ships came in steadily all year (@fig:ships), while cargo grew month by month (@fig:cargo).

```chart {#fig:ships}
{ "caption": "Ships calling each month", "data": "data/monthly.csv",
  "x": "month", "y": "ships", "yLabel": "Ships", "geoms": [{ "type": "bar" }] }
```

```chart {#fig:cargo}
{ "caption": "Cargo handled, in tonnes", "data": "data/monthly.csv",
  "x": "month", "y": "tonnes", "geoms": [{ "type": "line" }, { "type": "point" }] }
```

Passenger numbers follow the summer ferries (@fig:passengers).

```chart {#fig:passengers}
{ "caption": "Ferry passengers", "data": "data/monthly.csv",
  "x": "month", "y": "passengers", "geoms": [{ "type": "area" }] }
```

The north and east quays share the load in the first half of the year (@fig:regions).

```chart {#fig:regions}
{ "caption": "Ships by quay, January to June", "data": "data/regions.csv",
  "x": "month", "y": "ships", "fill": "region", "stack": true, "geoms": [{ "type": "bar" }] }
```

Table: The busiest months {#tbl:busiest}

| Month | Ships | Tonnes |
| ----- | ----: | -----: |
| March | 54 | 1,447 |
| July  | 52 | 1,701 |
| May   | 50 | 1,522 |
