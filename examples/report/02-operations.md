# Operations

The harbour has three quays (@fig:map). Large ships stay longer at the berth (@fig:berth-time),
and the shallow berth keeps them waiting most (@fig:waits).

![Map of the harbour and its quays](art/harbour.svg){#fig:map}

```chart {#fig:berth-time}
{ "caption": "Hours at the berth by ship length (m)", "data": "data/berths.csv",
  "x": "length", "y": "hours", "color": "kind", "geoms": [{ "type": "point" }] }
```

```chart {#fig:waits}
{ "caption": "Hours waiting for a berth", "data": "data/waits.csv",
  "x": "berth", "y": "hours", "geoms": [{ "type": "box" }] }
```

Arrivals bunch on Tuesday and Thursday mornings (@fig:arrivals); containers are almost half the
cargo (@fig:mix).

```chart {#fig:arrivals}
{ "caption": "Arrivals by weekday and hour", "data": "data/arrivals.csv",
  "x": "hour", "y": "day", "fill": "arrivals", "geoms": [{ "type": "heatmap" }] }
```

```chart {#fig:mix}
{ "caption": "Cargo mix, share of tonnes", "fill": "cargo",
  "data": [{ "cargo": "Containers", "share": 46 }, { "cargo": "Bulk", "share": 28 },
           { "cargo": "Fuel", "share": 16 }, { "cargo": "Other", "share": 10 }],
  "geoms": [{ "type": "arc", "props": { "theta": "share" } }] }
```
