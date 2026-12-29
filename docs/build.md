# Build Live FX for SMK-37 Pro

For the RC6E reference use **Windows PowerShell 5.1** on Windows x64. The SDK sorts source names into its identity hash. PowerShell 7 can order the two factory include names differently and produce another identity from the same files. Keep the unmodified SDK and compare against the matching host build.

Use a separate, short, ASCII-only build path with spaces avoided. The native PI32 tools can fail on an otherwise valid path containing non-ASCII characters. Keep the two checkouts separate and create a **new output directory** on each preparation. Commands below start in the Live FX repository. No keyboard is required.

## 1. Pin OPEN and its SDK

Use Git, Python 3.10 or later and Node 22 or later. No Python dependencies are required for preparation.

```sh
git clone https://github.com/m-vave/smk37_open.git ../smk37_open
git -C ../smk37_open archive --format=zip --prefix=smk37_open/ -o ../open-v01.zip 931d8c0b8c07b0f8ab7a3b4904553a34575e18db
python tools/prepare.py ../open-v01.zip ../pro-live
```

Preparation checks the uncompressed names and bytes of the entire release, including compiler scripts and the SDK manifest. It applies the single reviewed RC6E adapter, verifies each destination, adds the panel modules and creates the compiled map. The original source archive stays unchanged. The output is a source tree. No updater, package transfer or board connection runs.

For a custom map use `python tools/prepare.py ../open-v01.zip ../pro-custom --profile pc/profiles/operator-mix.json`. To preserve factory fallback voices outside the board, run `python tools/factory.py ../open-v01.zip ../original-voices`. The latter exports four 32-voice banks with notices. It cannot read a user's keyboard or back up user data.

RC6E uses checked backward copies as well as a shared Huffman table for immutable LCD labels. The [caption packer](../tools/pack_labels.py) runs after the screen source passes its digest check. It compacts constant text into a prefix table, verifies every reference, and leaves writable and fixed-width text arrays alone. The prepared application expands the table at screen initialization and reconstructs 355 menu pointers in static RAM to conserve Pro application space. All direct captions and all menu strings are compared with the source. The C caption test compares every expanded byte with its source across two starts.

The normal build keeps 128 unique ROM voices. The original OPEN factory resource is repacked losslessly and validated before the build. The replacement decoder receives only the pinned data. Each of the 65 delta records refers to one of 63 complete records. Decoding takes at most two passes with one 128-byte working array. Sixteen empty performance templates replace the original demo projects. The advanced `--voices` size experiment can deliberately repeat a smaller number of fallback voices if you need more space for development. It never shrinks the 128 saved slots. Use the default 128 for the acceptance tests.

## 2. Build the target

Use the [official development kit's build instructions](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db#build) for the JieLi PI32 toolchain. The build was checked with the vendor's 2.5.3 distribution. Use the directory containing the toolchain's `bin` folder. PowerShell example with that path in `JL_PI32` and the WASI SDK path in `WASI_SDK_PATH`.

```powershell
& ../pro-live/sdk/Build.ps1 -Model pro -FirmwareOnly -Toolchain $env:JL_PI32
Get-Content ../pro-live/build/pro/firmware-report.json
Get-Content ../pro-live/build/pro/package-report.json
```

Check the output for the fixed Pro entry point, SRAM and transport tests, exact image length and the offline flash layout. A successful link alone is insufficient. Leave the SDK, loader, model, section checks and reserved flash boundaries unchanged. A custom build is a separate development artifact. The [release verification](verification.md) applies to the specified image only. Never use an Elite image for the Pro.

For the reviewed RC6E default OPEN Live configuration only, compare the native build against the reference before considering any bench work.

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
node tools/test-master.cjs $env:LIVE_FX_WASM
node tools/test-take.cjs $env:LIVE_FX_WASM
node tools/test-create.cjs $env:LIVE_FX_WASM
node tools/test-record-recovery.cjs $env:LIVE_FX_WASM
node tools/test-sequencer.cjs $env:LIVE_FX_WASM
node tools/test-simple.cjs $env:LIVE_FX_WASM
node tools/test-titles.cjs $env:LIVE_FX_WASM
node tools/test-session.cjs $env:LIVE_FX_WASM
node tools/test-focus.cjs $env:LIVE_FX_WASM
node tools/test-routes.cjs $env:LIVE_FX_WASM
node tools/test-extremes.cjs $env:LIVE_FX_WASM
node packaging/test-startup.cjs $env:LIVE_FX_WASM
node tools/test-pages.cjs $env:LIVE_FX_WASM
node tools/render-rc6.cjs $env:LIVE_FX_WASM ../rc6-frames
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

### Independent LCD comparison

Prepare a separate test directory using the same inputs. In that copy only, insert `refresh = 1;` at the start of `draw()` in `app/screen.c`. Build **only the Web preview** there. This forces a full repaint on every draw. Pass the unchanged simulator first and that independent variant second.

~~~powershell
node tools/test-repaint.cjs $env:LIVE_FX_WASM ../full-redraw/build/web/simulator.wasm
~~~

For an extra input-routing check, build another Web-only copy with the conditional immediately above `#define FM1_VIRTUAL_KEYS` in that file set to `#if 0`. Run the same 20 panel suites against the resulting simulator. This tests the Pro path with the generic FM1 virtual key translator excluded. Neither test fixture is an updater input.

### Long recording test

The optional continuous session uses a single virtual boot. Run the tests on the simulator only. The first number is the number of takes, in multiples of twelve. The second swaps keys and drums after one or two takes. The test uses no hardware MIDI ports or keyboard storage.

~~~powershell
node tools/test-record-recovery.cjs $env:LIVE_FX_WASM --soak 4800 1
node tools/test-record-recovery.cjs $env:LIVE_FX_WASM --soak 2400 2
~~~

The runner alternates normal exits, clock loss during count or record, Stop with a following hit, and rapid Stop/Continue. It checks every track for unintended steps and reports simulated flash activity after the initial setup.

### RC6E performance panel

Use the exact RC6E WebAssembly file to build the silent practice panel. The module digest is pinned to the local RC6E candidate. The panel runs the real control logic, LCD frames and virtual RGB values. Only the on-screen lighting diffusion is illustrative. It requires no keyboard, MIDI permissions, audio or camera. Export .fm1 before reloading. The Restart button keeps virtual slots within this tab. The [file compatibility test](../packaging/test-loop-project.cjs) uses the upstream WebUpdate.js project reader with mocked storage and no hardware.

```powershell
python tools/bundle-rc6.py $env:LIVE_FX_WASM ../RC6E-panel.html
$env:LIVE_FX_RC6_PANEL = (Resolve-Path ../RC6E-panel.html).Path
node --test pc/tests/pad-rc6.test.cjs
```

To include every optional PC test in one run, also set `LIVE_FX_HTML` to the freshly built editor and `LIVE_FX_RC5_PANEL` to the historical RC5 practice panel built with its matching module. Keep `LIVE_FX_RC6_PANEL` and `LIVE_FX_WASM` set as above. Rerun the PC test list after setting all four. The [kit checks](../packaging/README.md) include separate browser tests for responsive controls and the WAV workflow.

The historical file name `test-rc3.cjs` refers to the first saved lighting layout. To test compatibility with [D1](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-diag.1), pass a D1 simulator as the second file argument. This copies only virtual storage between instances. The hands-free suite also runs entirely in memory. RC6E has no camera bench or USB light-control endpoint.

To run the optional browser test, use a local Playwright and Chromium installation. Set `LIVE_FX_HTML` to the absolute editor HTML path and `LIVE_FX_CHROME` if needed. The editor build without a simulator uses `python tools/bundle.py ../Editor.html`. Use a fresh name for each output.

## 5. Local qualification

Use Windows PowerShell 5.1, the native JieLi 2.5.3 toolchain and WASI SDK 27. Set FM1_PI32_TOOLCHAIN to the directory containing the toolchain's bin directory and FM1_WASI_SDK to the root of WASI SDK. In the prepared directory, build an offline package. The following reference uses a **reserved future URL** to reproduce the integrated HTML. The URL is not a published file or a working download.

```powershell
./sdk/Build.ps1 -Model pro -Package -SourceUrl 'https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.6e/SMK37-Live-FX-RC6E-corresponding-source.zip'
```

Compare two independent preparations. Check both with the read-only candidate checker. Compare the firmware, WebAssembly and workbench bytes and the [build record](verification.md#build-record). Run the [offline preview packager](../packaging/README.md) to create the local player tools. The integrated workbench contains an installer and stays outside that kit.

Do not distribute a workbench until the matching source and scripts are public at the URL embedded in that workbench. Preserve license files and all SDK terms. Only RC5 has a published [installation and recovery guide](preflight.md). See the separate hardware reports for [RC6](rc6-hardware.md), [RC6B](rc6b-hardware.md) and [RC6C](rc6c-hardware.md).
