# Monbo API

This is the backend API for Monbo, built with FastAPI, a modern web framework for building APIs with Python.

## Project Structure

```
apps/api/
├── app/
│  ├── maps/
│  │   ├── index.json  # Map index with metadata
│  │   ├── layers/rasters/  # Map assets (.tiff)
│  │   ├── metadata/
│  │   │   ├── attributes/  # Map attributes
│  │   │   │   ├── en/  # English attributes
│  │   │   │   └── es/  # Spanish attributes
│  │   │   └── considerations/  # Map considerations
│  │   │       ├── en/  # English considerations
│  │   │       └── es/  # Spanish considerations
│  ├── models/  # Request and response models
│  ├── modules/  # Route handlers for the application, organized by feature
│  ├── templates/  # HTML templates for responses
│  ├── utils/  # Utility functions
│  ├── main.py  # FastAPI application entry point
├── tests/  # Additional test cases
├── pyproject.toml  # Project metadata + Python dependencies (managed by uv)
├── uv.lock  # Fully resolved, pinned dependency lockfile
├── .python-version  # Pinned Python version (3.13)
├── package.json  # Node.js package file to manage commands
├── Dockerfile.dev / Dockerfile.prod  # Docker build configurations
└── .env.template  # Template for environment variables
```

## Tooling

Python dependencies are managed with [uv](https://docs.astral.sh/uv/). `pyproject.toml`
declares production dependencies plus a `dev` dependency-group (pytest, pytest-cov,
ruff, black, mypy, memory-profiler), and `uv.lock` is the single source of truth for
resolved versions.
Install uv with `curl -LsSf https://astral.sh/uv/install.sh | sh` (see the
[uv docs](https://docs.astral.sh/uv/getting-started/installation/) for other methods).

## Core functionalities

These are the core modules of the API:

### 1. Polygons Validation

This module is responsible for validating the polygons and points of interest. The current implemented validations are:

- Polygons overlap
  ![](/docs/polygon_overlap_example.png)

- Invalid geometries:
  - Polygons self-intersections
    ![](/docs/polygon_self_intersection_example.png)
  - Polygon with few points
    ![](/docs/polygon_few_points_example.png)
- Empty polygons
- Points over 4 ha (`point_area_over_limit`): the EUDR requires a larger plot to be declared as a polygon (see `docs/polygon_area_calculation.md`, "Points over 4 ha")

The libraries used for this module are:

- [Shapely](https://shapely.readthedocs.io/en/stable/)

The web explains these checks to its users on its documentation page (`/documentation#validation`), from `apps/web/src/content/documentation/{es,en}/validation.md`: update it whenever a check changes.

### 2. Deforestation Analysis

This module is responsible for analyzing the deforestation of the polygons and points of interest.

This module uses the raster layers under `MAPS_ROOT`: locally, by default, the Git-tracked `apps/api/app/maps` directory (Git LFS); in Azure, the Azure Files share (see `docs/maps.md`).

The libraries used for this module are:

- [Shapely](https://shapely.readthedocs.io/en/stable/): for geometric operations
- [Rasterio](https://rasterio.readthedocs.io/en/stable/): for raster data processing and manipulation
- [Geopandas](https://geopandas.org/en/stable/): for geospatial data handling
- [Mercantile](https://mercantile.readthedocs.io/en/stable/index.html): for tile calculations
- [Numpy](https://numpy.org/): for numerical operations
- [Pillow](https://pillow.readthedocs.io/en/stable/): for image processing
- [asyncio](https://docs.python.org/3/library/asyncio.html): for asynchronous operations and context management

The deforestation percentage is the share of the polygon's area that lies on loss pixels:

$$
\text{deforestationPercentage} = \frac{\sum_{\text{loss pixels}} \text{area}(\text{pixel} \cap \text{polygon})}{\text{area}(\text{polygon})}
$$

with the following considerations:

- The pixels the polygon overlaps are found using [rasterio's mask](https://rasterio.readthedocs.io/en/latest/api/rasterio.mask.html) method, with `all_touched=True` so that the pixels it only grazes are included.
- Each loss pixel counts by the part of it inside the polygon, not in full: a pixel the polygon only grazes adds that sliver. So the percentage is never above 100%, and a polygon smaller than a pixel gets the share of it on loss.
- Both areas are measured in the raster's CRS, with each pixel's square taken from the raster's transform (the layer's `pixel_size` doesn't enter it). In a projected CRS they are exact; in EPSG:4326 the ratio of two areas a few hundred metres across is the same as on the ground.
- Whether a farm can be measured at all is decided by its geodesic area on the WGS84 ellipsoid (`GeometryCalculator`, see [`docs/polygon_area_calculation.md`](../../docs/polygon_area_calculation.md)): an empty, invalid or zero-area polygon has no percentage (`null`), as does one outside the raster.

So, if a 10-hectare polygon lies on 20 whole loss pixels of 900 m² and on half of 4 more, the deforestation percentage would be (20 + 2) × 900 m² / 100,000 m² = 19.8%.

The step-by-step calculation, how the area of each pixel's part inside the polygon is measured, and the method used before October 2026 are in [`docs/deforestation_calculation.md`](../../docs/deforestation_calculation.md).

### 3. Report Generation

This module is responsible for providing the necessary data and assets to generate, at Frontend, the PDF report for the deforestation analysis.

Also, view the report generation docs at Frontend documentation [here](apps/web/README.md).

The file generated is a JPEG image combining a satellite background with the polygon drawn on top of it and the deforestation areas surrounding the polygon. Each farm's satellite image is fetched from Google once and reused for every layer (see [the architecture](/docs/architecture.md#4-report-images)).

![](/docs/deforestation_image_example.png)

The libraries used for this module are:

- **PIL (Pillow)**: primary image processing library for creating, manipulating, and combining images
- **numpy**: for numerical operations and array manipulation of raster data
- **shapely**: for geometric operations, polygon/point handling, and spatial calculations
- **pyproj**: for coordinate system transformations (WGS84 to Web Mercator)
- **rasterio**: for reading and manipulating raster data (TIF files)
- **geopandas**: for geospatial data handling
- **httpx**: for making HTTP requests to Google Maps API
- **urllib.parse**: for URL parsing and manipulation
- **hashlib**: for generating cryptographic hashes
- **hmac**: for HMAC signature generation
- **base64e**: for encoding/decoding data
- **asyncio**: for asynchronous operations and context management
- **io**: for BytesIO operations
- **math**: for mathematical calculations
- **typing**: for type hints
- **types**: for type checking in context managers

## Running the Application

There are many ways to run the API application. In any case the API will be available at `http://localhost:8000`.

First, you need to create a `.env` file in the `apps/api` directory containing the environment variables (please use the `.env.template` file as a template). If you are using the Docker approach, DO NOT use string quotes for the values.

Then, execute the following command:

### 1. Using Docker for development mode

You can run the API in a Docker container in development mode. The source code (including the `.env` file) will be mounted as a docker volume. This approach supports hot-reloading.

```sh
cd apps/api
docker build -f Dockerfile.dev -t monbo-api-dev .
docker run -d -p 8000:8000 --name monbo-api-dev-container -v $(pwd):/app monbo-api-dev
```

### 2. Using Docker for production mode

You can build and run the API image in a Docker container. Note that this approach does not support hot-reloading.

The image carries no layers (`.dockerignore` leaves out `app/maps`), and the API refuses to start without them, so mount a layers folder and point `MAPS_ROOT` at it. To use the Git-tracked layers (after `git lfs pull`), read-only:

```sh
cd apps/api
docker build -f Dockerfile.prod -t monbo-api-prod .
docker run -d -p 8000:8000 --name monbo-api-prod-container --env-file <env-file-relative-path> \
  -v "$PWD/app/maps:/maps:ro" -e MAPS_ROOT=/maps monbo-api-prod
```

### 3. Run FastAPI in development mode

We use [uv](https://docs.astral.sh/uv/) to manage the Python environment and `pnpm` to
standardize command execution using the `package.json` file's scripts (each script
delegates to uv), similar to the frontend. This will start the FastAPI development
server with hot-reloading.

uv creates and manages the virtual environment automatically, pinned to Python 3.13 via
`.python-version` — no manual `venv` step is required. Install the dependencies and run
the development server:

```sh
pnpm install   # delegates to `uv sync`
pnpm dev       # delegates to `uv run fastapi dev ./app/main.py`
```

Or use uv directly:

```sh
uv sync
uv run fastapi dev ./app/main.py
```

### 4. Run FastAPI in production mode

We use pnpm to standardize command execution using the `package.json` file's scripts
(each script delegates to uv), similar to the frontend. This will start the FastAPI
production server.

uv manages the virtual environment automatically (Python 3.13), so no manual `venv` step
is required. Install the dependencies and run the production server:

```sh
pnpm install   # delegates to `uv sync`
pnpm start     # delegates to `uv run uvicorn app.main:app ...`
```

Or use uv directly:

```sh
uv sync
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 12
```

## Dependencies

The API requires the following dependencies:

| Package           | Version | Description                                                                 |
| ----------------- | ------- | --------------------------------------------------------------------------- |
| fastapi[standard] | 0.115.6 | FastAPI framework with the `standard` extra (uvicorn, Jinja2, etc.)         |
| shapely           | 2.0.6   | Geometric objects and operations                                            |
| pyproj            | 3.7.0   | Cartographic projections and coordinate transformations                     |
| uvicorn           | 0.34.0  | ASGI server for running FastAPI applications                                |
| httpx             | 0.28.1  | HTTP client for Python                                                      |
| geopandas         | 1.0.1   | Geospatial data handling in Python                                          |
| rasterio          | 1.4.3   | Geospatial raster data access                                               |
| colorlog          | 6.9.0   | Colored logging for Python                                                  |
| mercantile        | 1.2.1   | Tile-based mapping utilities                                                |
| pillow            | 11.1.0  | Image processing capabilities                                               |
| python-dotenv     | 1.0.1   | Read key-value pairs from a .env file and set them as environment variables |
| pycountry         | 24.6.1  | ISO country/subdivision databases                                           |

The full, resolved and pinned dependency set (including transitive dependencies and the
`dev` group: pytest 8.3.4, pytest-cov 6.0.0, ruff, black, mypy, memory-profiler) lives
in `uv.lock`.
Run `uv sync` (or `pnpm install`) to install everything from the lockfile, or
`uv sync --no-dev` to install production dependencies only.

## Available Scripts

The `package.json` file is used to standardize the execution of commands across environments, making it easier to work with both frontend and backend using pnpm.

- **pnpm install** - Install Python dependencies (`uv sync`)
- **pnpm start** - Run FastAPI server in production mode (`uv run uvicorn ...`)
- **pnpm dev** - Run FastAPI development server with hot reload (`uv run fastapi dev ...`)
- **pnpm test** - Run unit tests with pytest (`uv run pytest`)
- **pnpm lint** - Run ruff + black + mypy checks, matching CI (`uv run ruff check . && uv run black --check . && uv run mypy app`)
- **pnpm build** - Build the production Docker image
- **pnpm profile:cprofile** - Run the server under cProfile (`uv run python -m cProfile ...`)
- **pnpm profile:memory** - Run the server under memory-profiler's `mprof` (`uv run mprof run ...`)

All scripts delegate to uv, so you can also invoke the underlying commands directly, e.g.
`uv run pytest` or `uv run ruff check .`.

## Environment Variables

The application requires the following environment variables to be set:

- `GCP_MAPS_PLATFORM_API_KEY`: Google Maps Platform API key for accessing Google Maps services
- `GCP_MAPS_PLATFORM_SIGNATURE_SECRET`: Google Maps Platform signature secret for accessing Google Maps services
- `OVERLAP_THRESHOLD_PERCENTAGE`: Defines the minimum percentage overlap required when comparing polygons (tolerance ceiling). Used to determine when two polygons should be considered being overlapping. Type: Float. Range: 0-100. Default: 0
- `DEFORESTATION_THRESHOLD_PERCENTAGE`: the threshold, in percent, of a layer category that has no `threshold_percentage` of its own: the API uses it as that category's `thresholdPercentage` in `GET /categories`, and the frontend classifies the results of its layers with it (labels, colours, exports, the report). Type: Float. Range: 0-100. Default: 0. It is also published at `GET /config`; both thresholds are set only here, not in the frontend's environment.
- `MAPS_ROOT`: Directory with the layers: the per-country layout (`countries.json` plus one folder per country) or the flat one (a single `index.json`, served read-only). Default: `app/maps` (the Git-tracked layers, flat), which exists in a checkout but not in the production image: there it must be set to a mounted folder. The API refuses to start when the root holds neither layout. In Azure it points at the per-country layout on the mounted Azure Files share (`/mnt/maps`). See `docs/maps.md`.

Layers admin (optional). The `/admin` routes only exist when `ADMIN_SESSION_SECRET` is set and `MAPS_ROOT` has the per-country layout. Each country's admin passkey is created with `uv run python -m app.modules.admin.countries add <CC>` (it prints the passkey once; only its hash is stored, in `countries.json`):

- `ADMIN_SESSION_SECRET`: Key that signs admin session tokens (at least 32 bytes). Changing it signs every admin out.
- `ADMIN_SESSION_TTL_MINUTES`: Minutes an admin session lasts. Default: 60
- `ADMIN_ALLOWED_ORIGIN`: Frontend origin allowed to call the admin routes (e.g. `http://localhost:3000`). Default: no Origin check
- `ADMIN_MAX_UPLOAD_MB`: Largest raster upload, in MB. Default: 500
- `ADMIN_STAGING_DIR`: Local directory where raster uploads are staged and processed. Default: `/tmp/monbo-staging`

To try the admin locally without modifying Git-tracked files, migrate `app/maps` into `.local-maps` (ignored by Git) with `uv run python -m app.modules.layers.migrate_countries --source app/maps --target .local-maps` and set `MAPS_ROOT=.local-maps`. `ADMIN_PASSKEY_HASH` from earlier releases is ignored.

Usage metrics (optional):

- `USAGE_DIR`: Folder where usage events are appended (`<USAGE_DIR>/<YYYY-MM>/<replica>-<pid>.jsonl`) and where the admin usage page keeps its monthly rollups (`<USAGE_DIR>/rollups/`). Unset: events only go to stdout, and the usage page says metrics aren't configured. In Azure: `/mnt/maps/usage`, on the layers share. Locally, use `.usage` (ignored by Git), never a folder under the Git-tracked `app/maps`.

For local development, you can set the environment variables in a `.env` file. The `.env.template` file is provided as a reference.

## Development Guidelines

### Code Style and Conventions

- We follow **PEP 8** for Python code formatting.
- API endpoints follow **RESTful** conventions.
- Dependency injection is used for shared services.
- Logging is configured using the **logging** module.

### Testing

Run tests with:

**Command:**

```sh
pnpm test
```

or directly with:

**Command:**

```sh
uv run pytest
```

### Changing a contract

The API's OpenAPI document is the contract with the frontend, which generates its types
from it. It is committed as `openapi.json`. To change a request or response:

1. Edit the Pydantic model (every JSON route declares a `response_model`).
2. Run `pnpm contracts` at the repository root. It rewrites `openapi.json`
   (`uv run python -m app.openapi`) and the frontend's `src/api/schema.d.ts`.
3. Fix what the frontend's `tsc --noEmit` reports, and commit both generated files with
   the change.

Response models describe what the API actually returns: a field the response always
includes is required, even when it has a default (set
`json_schema_serialization_defaults_required` on the model; `tests/test_openapi.py`
fails otherwise), and a field whose shape depends on a `type` is a discriminated union.

## Continuous Integration

Pull requests into `dev` and `main` marked "ready for review" are validated by the
`Test and static checks` job of the `CI` GitHub Actions workflow
(`.github/workflows/ci.yml`), which runs `uv sync --frozen`, `uv run pytest`, and the
`ruff`/`black`/`mypy` checks, then `uv run python -m app.openapi --check`, which fails
when `openapi.json` doesn't match the models. It runs when the PR changes `apps/api/`
(or the workflow itself); otherwise it is skipped, which counts as passed. Draft PRs are
skipped.

These checks are **blocking**: every step runs without `continue-on-error`, so the job
fails (and the pull request is prevented from merging, once branch protection requires
the check) if the suite, lint, formatting, or type checks fail. The pytest run includes
the deterministic numeric baseline gate (`tests/test_numeric_baseline.py`), which
re-runs the deforestation fixture under the committed lock (numpy 2) and compares it
against the version-controlled numpy 1 reference within the tolerances defined by the
`python-dependency-toolchain` spec.

## Dependency updates

Python dependencies here are updated by Dependabot (`uv` ecosystem, weekly) — see the
root README for the full policy. One thing it does **not** cover:

> **The uv binary version is a manual bump.** Both Dockerfiles pull the uv binary with
> `COPY --from=ghcr.io/astral-sh/uv:<version>`, and Dependabot's Docker parser only
> reads lines beginning with `FROM`, so that image is outside its reach. The version
> appears in **three** places and they must be changed together:
>
> 1. `apps/api/Dockerfile.dev`
> 2. `apps/api/Dockerfile.prod`
> 3. `.github/workflows/ci.yml` — the `astral-sh/setup-uv` `version:` input, in the `api` job
>
> If they drift, the image and CI resolve dependencies with different uv versions,
> which is exactly the kind of difference a `--frozen` install is supposed to rule out.

## API Documentation

FastAPI provides interactive API documentation:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Deployment

TODO
