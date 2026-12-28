# Build Live FX for SMK-37 Pro

For the RC5 reference use **Windows PowerShell 5.1** on Windows x64. The SDK sorts source names into its identity hash. PowerShell 7 can order the two factory include names differently and produce another identity from the same files. Keep the unmodified SDK and compare against the matching host build.

Use a separate, short, ASCII-only build path with spaces avoided. The native PI32 tools can fail on an otherwise valid path containing non-ASCII characters. Keep the two checkouts separate and create a **new output directory** on each preparation. Commands below start in the Live FX repository. No keyboard is required.

## 1. Pin OPEN and its SDK

Use Git, Python 3.10 or later and Node 22 or later. No Python dependencies are required for preparation.

```sh
git clone https://github.com/m-vave/smk37_open.git ../smk37_open
git -C ../smk37_open archive --format=zip --prefix=smk37_open/ -o ../open-v01.zip 931d8c0b8c07b0f8ab7a3b4904553a34575e18db
python tools/prepare.py ../open-v01.zip ../pro-live
```

Preparation checks the uncompressed names and bytes of the entire release, including compiler scripts and the SDK manifest. It applies the single reviewed RC5 adapter, verifies each destination, adds the panel modules and creates the compiled map. The original source archive stays unchanged. The output is a source tree. No updater, package transfer or board connection runs.

For a custom map use `python tools/prepare.py ../open-v01.zip ../pro-custom --profile pc/profiles/operator-mix.json`. To preserve factory fallback voices outside the board, run `python tools/factory.py ../open-v01.zip ../original-voices`. The latter exports four 32-voice banks with notices. It cannot read a user's keyboard or back up user data.

RC5 uses checked backward copies as well as a shared Huffman table for immutable LCD labels. The [caption packer](../tools/pack_labels.py) runs after the screen source passes its digest check. It compacts constant text into a prefix table, verifies every reference, and leaves writable and fixed-width text arrays alone. The prepared application expands the table at screen initialization and reconstructs 218 menu pointers in static RAM to conserve Pro application space. All 346 direct captions and all menu strings are compared with the source. The C caption test compares every expanded byte with its source across two starts.

The normal build keeps 128 unique ROM voices. The original OPEN factory resource is repacked losslessly and validated before the build. The replacement decoder receives only the pinned data. Each of the 65 delta records refers to one of 63 complete records. Decoding takes at most two passes with one 128-byte working array. Sixteen empty performance templates replace the original demo projects. The advanced `--voices` size experiment can deliberately repeat a smaller number of fallback voices if you need more space for development. It never shrinks the 128 saved slots. Use the default 128 for the acceptance tests.

## 2. Build the target

Use the [official development kit's build instructions](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db#build) for the JieLi PI32 toolchain. The build was checked with the vendor's 2.5.3 distribution. Use the directory containing the toolchain's `bin` folder. PowerShell example with that path in `JL_PI32` and the WASI SDK path in `WASI_SDK_PATH`.

```powershell
& ../pro-live/sdk/Build.ps1 -Model pro -FirmwareOnly -Toolchain $env:JL_PI32
Get-Content ../pro-live/build/pro/firmware-report.json
Get-Content ../pro-live/build/pro/package-report.json
```

Check the output for the fixed Pro entry point, SRAM and transport tests, exact image length and the offline flash layout. A successful link alone is insufficient. Leave the SDK, loader, model, section checks and reserved flash boundaries unchanged. A custom build is a separate development artifact. The [release verification](verification.md) applies to the specified image only. Never use an Elite image for the Pro.

For the reviewed RC5 default OPEN Live configuration only, compare the native build against the reference before considering any bench work.

```sh
python tools/check_candidate.py ../pro-live
python tests/test_candidate.py ../pro-live
```

The [read-only checker](../tools/check_candidate.py) accepts a local prepared tree or a single package file. A file-only match covers the package length and SHA-256. A tree check also covers the map, generated screen, caption and voice tables, SDK manifest, factory restore reference, build identity, ELF report, linker tests and the reserved regions. A different preset or modified build needs its own review. The checker has no device interface and cannot qualify a board.

## 3. Run offline tests

```sh
python tools/test.py --compare-chords --open ../pro-live
python tests/test_factory.py ../open-v01.zip
python tests/test_caption_tokens.py
python tests/test_profiles.py
python tests/test_usb_inventory.py
```

For Windows with Zig 0.14.1 use `python tools/test.py --compare-chords --open ../pro-live --zig path/to/zig.exe`. The optional `--compare-chords` check uses Node.js to compare the C note line and PC editor across all 24,576 nonempty pitch-class sets with a designated bass. The dispatcher harness compiles the prepared application against synthetic engine calls and verifies the native control paths. The factory test compares all 128 original VMEM timbres byte for byte.

## 4. Exercise the virtual instrument

The browser target uses [WASI SDK 27](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-27). These are local PowerShell commands.

```powershell
& ../pro-live/tools/Build-Web.ps1 -WasiSdk $env:WASI_SDK_PATH -LocalPreview
$env:LIVE_FX_WASM = (Resolve-Path ../pro-live/build/web/simulator.wasm).Path
node tools/test-simulator.cjs $env:LIVE_FX_WASM
python tools/bundle.py ../Live-FX.html --simulator $env:LIVE_FX_WASM
node tools/test-display.cjs $env:LIVE_FX_WASM
node tools/test-pad-lights.cjs $env:LIVE_FX_WASM
node tools/test-rc3.cjs $env:LIVE_FX_WASM
node tools/test-rc5.cjs $env:LIVE_FX_WASM
node tools/test-gestures.cjs $env:LIVE_FX_WASM
node tools/test-hands-free.cjs $env:LIVE_FX_WASM
node tools/test-performance.cjs ../Live-FX.html
node tools/test-boot-profile.cjs $env:LIVE_FX_WASM pc/profiles/open-live.json
$tests = Get-ChildItem pc/tests -Filter '*.test.cjs' | ForEach-Object { $_.FullName }
node --test --test-concurrency=2 @tests
```

Use the default mapping for the performance test. It verifies the embedded module checksum, runs the actual synth entirely in memory and checks note ownership at the moment of each edit. To verify a custom startup map, give the boot-profile test the JSON used for that build. It reads all sixteen assignments over a virtual port after a fresh start and a soft restart. It sends no profile replacement.

### RC5 performance panel

Use the exact RC5 WebAssembly file to build the silent practice panel. The module digest is pinned to the release. The panel runs the real control logic, LCD frames and virtual RGB values. Only the on-screen lighting diffusion is illustrative. It requires no keyboard, MIDI permissions, audio or camera. Reloading starts a new virtual session.

```powershell
python tools/bundle-rc5.py $env:LIVE_FX_WASM ../RC5-panel.html
$env:LIVE_FX_RC5_PANEL = (Resolve-Path ../RC5-panel.html).Path
node --test pc/tests/pad-rc5.test.cjs
```

The historical file name `test-rc3.cjs` refers to the first saved lighting layout. To test compatibility with [D1](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-diag.1), pass a D1 simulator as the second file argument. This copies only virtual storage between instances. The hands-free suite also runs entirely in memory. RC5 has no camera bench or USB light-control endpoint.

To run the optional browser test, use a local Playwright and Chromium installation. Set `LIVE_FX_HTML` to the absolute editor HTML path and `LIVE_FX_CHROME` if needed. The editor build without a simulator uses `python tools/bundle.py ../Editor.html`. Use a fresh name for each output.

## 5. Distribution and recovery

For the unmodified reference tree, use Windows PowerShell 5.1, the [JieLi 2.5.3 toolchain](https://jl-update.oss-cn-shenzhen.aliyuncs.com/2.5.3.exe) and WASI SDK 27. Set `FM1_PI32_TOOLCHAIN` to the directory containing the toolchain’s bin directory and `FM1_WASI_SDK` to the root of WASI SDK. From the prepared directory, run the following command.

```powershell
./sdk/Build.ps1 -Model pro -Package -SourceUrl 'https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/SMK37-Live-FX-RC5-corresponding-source.zip'
```

The integrated file is `build/official-web/pro/SMK37-Open-Source.html`. Check its SHA-256 against the [reference](verification.md#build-record). This package includes a firmware installer. The separate editor and practice panel cannot install firmware.

The [corresponding source archive](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/SMK37-Live-FX-RC5-corresponding-source.zip) contains the prepared APP sources plus the editable project and build scripts. Its `assemble.py` verifies the original manufacturer kit and restores only the nine unchanged binary dependencies. Use the archive’s README for this alternative to step 1.

A modified build must link to its own matching, publicly downloadable source. Keep all applicable license files, SDK terms and installation scripts. Publish the exact matching source before distributing a workbench. Review [the backup and installation guide](preflight.md) before connecting hardware.
