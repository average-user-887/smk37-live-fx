# Build Live FX for SMK-37 Pro

Use a separate, short, ASCII-only build path with spaces avoided. The native PI32 tools can fail on an otherwise valid path containing non-ASCII characters. Keep the two checkouts separate and create a **new output directory** on each preparation. Commands below start in the Live FX repository. No keyboard is required.

## 1. Pin OPEN and its SDK

Use Git, Python 3.10 or later and Node 22 or later. No Python dependencies are required for preparation.

```sh
git clone https://github.com/m-vave/smk37_open.git ../smk37_open
git -C ../smk37_open archive --format=zip --prefix=smk37_open/ -o ../open-v01.zip 931d8c0b8c07b0f8ab7a3b4904553a34575e18db
python tools/prepare.py ../open-v01.zip ../pro-live
```

Preparation checks the uncompressed names and bytes of the entire release, including compiler scripts and the SDK manifest. It verifies all patch destinations, adds the panel modules and creates the compiled map. The original source archive stays unchanged. The output is a source tree. No updater, package transfer or board connection runs.

For a custom map use `python tools/prepare.py ../open-v01.zip ../pro-custom --profile pc/profiles/operator-mix.json`. To preserve factory fallback voices outside the board, run `python tools/factory.py ../open-v01.zip ../original-voices`. The latter exports four 32-voice banks with notices. It cannot read a user's keyboard or back up user data.

The normal build keeps 128 unique ROM voices. The original OPEN factory resource is repacked losslessly and validated before the build. The replacement decoder receives only the pinned data. Sixteen empty performance templates replace the original demo projects. The advanced `--voices` size experiment can deliberately repeat a smaller number of fallback voices if you need more space for development. It never shrinks the 128 saved slots. Use the default 128 for the acceptance tests.

## 2. Build the target

Use the [official development kit's build instructions](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db#build) for the JieLi PI32 toolchain. The build was checked with the vendor's 2.5.3 distribution. Use the directory containing the toolchain's `bin` folder. PowerShell example with that path in `JL_PI32` and the WASI SDK path in `WASI_SDK_PATH`.

```powershell
& ../pro-live/sdk/Build.ps1 -Model pro -FirmwareOnly -Toolchain $env:JL_PI32
Get-Content ../pro-live/build/pro/firmware-report.json
Get-Content ../pro-live/build/pro/package-report.json
```

Check the output for the fixed Pro entry point, SRAM and transport tests, exact image length and the offline flash layout. A successful link alone is insufficient. Leave the SDK, loader, model, section checks and reserved flash boundaries unchanged. The generated package remains an unqualified local development artifact. Never use an Elite image for the Pro.

## 3. Run offline tests

```sh
python tools/test.py --open ../pro-live
python tests/test_factory.py ../open-v01.zip
python tests/test_profiles.py
```

For Windows with Zig 0.14.1 use `python tools/test.py --open ../pro-live --zig path/to/zig.exe`. The original binding and note tests are independent of the platform. The dispatcher harness compiles the prepared application against synthetic engine calls and verifies the native control paths. The factory test compares all 128 original VMEM timbres byte for byte.

## 4. Exercise the virtual instrument

The browser target uses [WASI SDK 27](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-27). These are local PowerShell commands.

```powershell
& ../pro-live/tools/Build-Web.ps1 -WasiSdk $env:WASI_SDK_PATH -LocalPreview
$env:LIVE_FX_WASM = (Resolve-Path ../pro-live/build/web/simulator.wasm).Path
node tools/test-simulator.cjs $env:LIVE_FX_WASM
python tools/bundle.py ../Live-FX.html --simulator $env:LIVE_FX_WASM
$tests = Get-ChildItem pc/tests -Filter '*.test.cjs' | ForEach-Object { $_.FullName }
node --test --test-concurrency=2 @tests
```

To include the browser interaction test, make Playwright and its Chromium executable available and set `LIVE_FX_HTML` to the new HTML file. `LIVE_FX_CHROME` can select an existing Chromium executable. Tests needing an unavailable optional build are reported as skipped. For the editor alone, run `python tools/bundle.py ../Editor.html` without a simulator. Bundle generation refuses to overwrite an existing file.

## 5. Distribution and recovery

A private developer package is different from a redistributable firmware release. Supply the matching, complete application source, build and installation scripts, license text, notices, build identity and exact artifact checksums with any release. The upstream integrated packager also requires a stable, credential-free HTTPS link to the corresponding source archive. Do not treat the base OPEN repository alone as the source for Live FX.

The default development workflow stops before board access. Review [recovery and backups](factory.md) and [the acceptance checklist](spec.md) before arranging a physical test.
