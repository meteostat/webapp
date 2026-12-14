---
sidebar_position: 5
---

# Data Providers

Below is a table listing all available data providers integrated into Meteostat, along with their descriptions, supported granularities, and parameters.

The **Direct Point input** column shows which providers accept a Python `Point` (latitude and longitude). Select one explicitly when calling `ms.hourly()`. MET Norway supplies forecasts, and ERA5-Land supplies reanalysis and requires a Copernicus Climate Data Store API key. For historical station observations at a point, fetch data from nearby stations and [interpolate](./python/interpolation.md) it to that location.

::providers-table
