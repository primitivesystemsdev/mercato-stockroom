# Restock planner for Open Mercato

How many units would cover demand until the next delivery in nine out of ten simulations? Paste weekly sales for one product, enter the weeks until replenishment and compare the target with the units available today.

[Try the same sales history in Stockroom](https://primitive-stockroom.vercel.app/weekly/) or [download the sample CSV](https://primitive-stockroom.vercel.app/weeks.csv). You can check the numbers there before adding this experimental module to a development app.

The planner adapts [Stockroom’s browser calculation](https://github.com/primitivesystemsdev/nextjs-web-worker/blob/d20eaa2fff662dc99d7b9a5b12764626544741b4/lib/demand.ts). The worker runs in this tab. This module has no upload endpoint, saved history, database table, API key or purchase order action.

## Try one item

From this checkout with Node 24, check the numbers before changing an app. No packages, sign-in or network needed.

```sh
node preview.mjs --sample
```

With 180 units available and a four-week lead time, expect `{"target":199,"shortfall":19}`. In Open Mercato, open **Warehouse → Restock planner** and select **Load sample**, then **Calculate target** for the same result. At ten weeks the same history gives a target of **484**. Changing an input clears the previous result. **Clear** discards the draft.

For your own calculation, aggregate one SKU and warehouse into complete, consecutive seven-day periods. Paste plain CSV like this.

```csv
week,units
2026-01-05,42
2026-01-12,38
2026-01-19,51
2026-01-26,47
```

To check a private CSV from this checkout, run `node preview.mjs 4 180 < ../weeks.csv` in a shell with input redirection. The arguments are lead time in weeks and units available. Keep the file outside the repository. The command runs locally in the foreground and prints only the target and shortfall.

- Use the exact header, Monday dates in YYYY-MM-DD format (years 0001 to 9999) and 4 to 520 rows in ascending order. Each count must be a whole number from 0 to 1,000,000. Leave out customer, order and SKU identifiers.
- Include a zero for a week with known zero sales. Check missing weeks at the source. A gap, duplicate or invalid date stops the calculation and identifies the line.
- Choose a lead time of 1 to 12 weeks. Enter available units after commitments. The calculation ignores incoming deliveries.
- Use the planner for a quick estimate. It samples past weeks independently with replacement, using 5,000 trials and seed 7. The target is the 90th percentile of total units over the lead time. The shortfall is the positive difference between that target and available units, or zero.
- Stockouts can hide unmet demand. Short histories, promotions, seasonality and changing sales patterns can make this estimate misleading. Review actual orders and constraints before purchasing.

## Run the same calculation in a separate process

One product is quick to check in a tab. For a job that needs to finish after the tab closes, use the [Python worker example](https://github.com/primitivesystemsdev/examples/tree/191918e6661dee45d6c8ed4fd6a9a61d1589afcb/python/stockroom#finish-in-another-python-process). Start with the sample in the examples repository on macOS or Linux with Python 3.11+ and SQLite.

```sh
cd python &&
  python3 -EBS -m stockroom stockroom/weeks.csv --horizon 4
```

Compare `p90` with the target of 199. For your own data, use a private copy of the CSV and match the lead time. The worker needs only counts and forecast settings. Units available stay in the planner. Follow the linked steps to stage, review and approve a local batch. The module never starts one for you.

## Add the module to a development app

Use [Open Mercato 0.11.0](https://github.com/open-mercato/open-mercato/tree/v0.11.0) with Node 24 and React 19. Start with an initialized, disposable app. The host supplies React, `@open-mercato/shared` and `@open-mercato/ui`.

Choose one of the installation methods below. The package and source paths both use the module ID `stockroom`.

### Install a tagged version

Review the [v0.1.0 source](https://github.com/primitivesystemsdev/mercato-stockroom/tree/v0.1.0) and start with a clean working tree. With GitHub CLI signed in, use [Open Mercato’s module command](https://docs.openmercato.com/cli/module-add) from the app. For an app without GitHub CLI access, [copy the source](#copy-the-source) instead. The flag permits third-party code. The command can change dependencies and the enabled modules in the app.

```sh
yarn mercato module add 'github:primitivesystemsdev/mercato-stockroom#v0.1.0' --allow-third-party
```

Check the diff and confirm that the planner appears once in `enabledModules`. Then follow steps 3 and 4 below.

### Copy the source

1. Check that the app has no `stockroom` module. Copy this repository's `src/modules/stockroom/` into the app's `src/modules/`.
2. Add `{ id: 'stockroom', from: '@app' },` once to `enabledModules` in the app's `src/modules.ts`. In the Open Mercato monorepo the app directory is `apps/mercato/`.
3. In the configured host workspace, run `yarn generate` and `yarn typecheck`. Restart `yarn dev` after generation. Grant `stockroom.plan` to a test role through the app's access controls.
4. Visit `/backend/stockroom` as a permitted user. Check the sample, then try removing a week and confirm that the planner reports a gap. Change the organization and check that the draft clears. Check that a user without the feature cannot open the page.

### Edit Stockroom in its own checkout

If you plan to change the planner, use [Open Mercato’s `link` command](https://github.com/open-mercato/create-mercato-module/blob/56a3a7df74b5eba8551c0bf071d6989889eb246d/docs/guide.md#develop-in-the-dedicated-repository-without-leaving-your-app) **instead of steps 1 and 2**. Run it from the root of a clean, disposable standalone app with its own `node_modules`, Git, a signed-in GitHub CLI (`gh`) and support for directory symlinks. Stop the dev server and check that the app has no existing `stockroom` module or checkout.

```sh
npx create-mercato-module@0.6.0 link primitivesystemsdev/mercato-stockroom \
  --package @primitivesystemsdev/mercato-stockroom --no-generate &&
  git -C .mercato/module-repos/stockroom rev-parse HEAD
```

This clones the default branch, shares the app’s dependencies, links `src/modules/stockroom` to the checkout and registers it as `@app`. Before continuing with step 3, match the printed commit to the one you reviewed and check the change in `src/modules.ts`.

Edits through the link change the checkout under `.mercato/`. Committing the symlink alone leaves other developers without the source. `unlink` copies the current files into the app and keeps the checkout.

## Test without installing packages

Use Node 24.24.0 from the repository root.

```sh
node --test test/*.test.mjs
```

The tests check the sample across all twelve lead times, weekly input limits, the worker through a simulated message port, the public module exports and five translation catalogs. The package has also been checked with the Open Mercato 0.11.0 discovery code. A complete ERP install, browser session and role checks still need validation in your host app.

## How the package works

The [planner](src/modules/stockroom/backend/stockroom/Planner.js), [weekly input checks](src/modules/stockroom/lib/plan.js) and [forecast](src/modules/stockroom/lib/demand.js) are plain JavaScript. React renders the page with `createElement`. The worker uses a relative URL within the package. There is no compilation or install script.

Open Mercato discovers modules from a literal descriptor at `src/modules/stockroom/index.ts`. The six hand-written entrypoints in `dist/modules/stockroom/` are part of the source. Keep them in the repository and release tag. They expose the public page, permissions, privacy and data exit declarations and read the runtime metadata from `package.json`. A test compares that metadata with the discovery descriptor. The files in `types/` describe the exports to TypeScript consumers.

[MIT license](LICENSE)
