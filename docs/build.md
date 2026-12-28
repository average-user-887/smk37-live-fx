# Build Live FX for SMK-37 Pro

For the RC4 reference use **Windows PowerShell 5.1** on Windows x64. The SDK sorts source names into its identity hash. PowerShell 7 can order the two factory include names differently and produce another identity from the same files. Keep the unmodified SDK and compare against the matching host build.

Use a separate, short, ASCII-only build path with spaces avoided. The native PI32 tools can fail on an otherwise valid path containing non-ASCII characters. Keep the two checkouts separate and create a **new output directory** on each preparation. Commands below start in the Live FX repository. No keyboard is required.

## 1. Pin OPEN and its SDK

Use Git, Python 3.10 or later and Node 22 or later. No Python dependencies are required for preparation.

```sh
git clone https://github.com/m-vave/smk37_open.git ../smk37_open
git -C ../smk37_open archive --format=zip --prefix=smk37_open/ -o ../open-v01.zip 931d8c0b8c07b0f8ab7a3b4904553a34575e18db
python tools/prepare.py ../open-v01.zip ../pro-live
```

Preparation checks the uncompressed names and bytes of the entire release, including compiler scripts and the SDK manifest. It verifies every destination after the D1 patch, after the RC3 lighting patch and after the RC4 RGB adapter, adds the panel modules and creates the compiled map. The original source archive stays unchanged. The output is a source tree. No updater, package transfer or board connection runs.

For a custom map use `python tools/prepare.py ../open-v01.zip ../pro-custom --profile pc/profiles/operator-mix.json`. To preserve factory fallback voices outside the board, run `python tools/factory.py ../open-v01.zip ../original-voices`. The latter exports four 32-voice banks with notices. It cannot read a user's keyboard or back up user data.

RC4 uses checked backward copies as well as a shared Huffman table for immutable LCD labels. The [caption packer](../tools/pack_labels.py) runs after the screen source passes its digest check. It compacts constant text into a prefix table, verifies every reference, and leaves writable and fixed-width text arrays alone. The prepared application expands the table at screen initialization and reconstructs 212 menu pointers in static RAM to conserve Pro application space. All 296 direct captions and all menu strings are compared with the source. The C caption test compares every expanded byte with its source across two starts.

The normal build keeps 128 unique ROM voices. The original OPEN factory resource is repacked losslessly and validated before the build. The replacement decoder receives only the pinned data. Each of the 65 delta records refers to one of 63 complete records. Decoding takes at most two passes with one 128-byte working array. Sixteen empty performance templates replace the original demo projects. The advanced `--voices` size experiment can deliberately repeat a smaller number of fallback voices if you need more space for development. It never shrinks the 128 saved slots. Use the default 128 for the acceptance tests.

## 2. Build the target

Use the [official development kit's build instructions](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db#build) for the JieLi PI32 toolchain. The build was checked with the vendor's 2.5.3 distribution. Use the directory containing the toolchain's `bin` folder. PowerShell example with that path in `JL_PI32` and the WASI SDK path in `WASI_SDK_PATH`.

```powershell
& ../pro-live/sdk/Build.ps1 -Model pro -FirmwareOnly -Toolchain $env:JL_PI32
Get-Content ../pro-live/build/pro/firmware-report.json
Get-Content ../pro-live/build/pro/package-report.json
```

Check the output for the fixed Pro entry point, SRAM and transport tests, exact image length and the offline flash layout. A successful link alone is insufficient. Leave the SDK, loader, model, section checks and reserved flash boundaries unchanged. The generated package remains an unqualified local development artifact. Never use an Elite image for the Pro.

For the reviewed RC4 default OPEN Live configuration only, compare the native build against the reference before considering any bench work.

```sh
python tools/check_candidate.py ../pro-live
python tests/test_candidate.py ../pro-live
```

The [read-only checker](../tools/check_candidate.py) accepts a local prepared tree or a single package file. A file-only match covers the package length and SHA-256. A tree check also covers the map, generated screen, caption and voice tables, SDK manifest, factory restore reference, build identity, ELF report, linker tests and the reserved regions. A different preset or modified build needs its own review. The checker has no device interface and cannot qualify a board.

## 3. Run offline tests

```sh
python tools/test.py --open ../pro-live
python tests/test_factory.py ../open-v01.zip
python tests/test_caption_tokens.py
python tests/test_profiles.py
python tests/test_usb_inventory.py
```

For Windows with Zig 0.14.1 use `python tools/test.py --open ../pro-live --zig path/to/zig.exe`. The original binding and note tests are independent of the platform. The dispatcher harness compiles the prepared application against synthetic engine calls and verifies the native control paths. The factory test compares all 128 original VMEM timbres byte for byte.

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
node tools/test-rc4.cjs $env:LIVE_FX_WASM
node tools/test-performance.cjs ../Live-FX.html
node tools/test-boot-profile.cjs $env:LIVE_FX_WASM pc/profiles/open-live.json
$tests = Get-ChildItem pc/tests -Filter '*.test.cjs' | ForEach-Object { $_.FullName }
node --test --test-concurrency=2 @tests
```

Use the default mapping for the performance test. It verifies the embedded module checksum, runs the actual synth entirely in memory and checks note ownership at the moment of each edit. To verify a custom startup map, give the boot-profile test the JSON used for that build. It reads all sixteen assignments over a virtual port after a fresh start and a soft restart. It sends no profile replacement.

### RC4 panel

The existing filenames keep the RC3 panel path. This branch pins the RC4 simulator. Enter **D1 pad test**, then select **→ Bit shift** to see the new sequence. The LCD renders the same firmware view as the board.

The silent panel reads the built simulator's RGB values and its 240 × 240 display. It opens no MIDI or camera interface. Color diffusion is illustrative. Selecting a mode drives GLOBE and K6 through the simulated panel. **Save & restart simulator** exercises in-memory persistence. Closing or reloading the page loses virtual storage.

```powershell
python tools/bundle-rc3.py $env:LIVE_FX_WASM ../RC4-panel.html
$env:LIVE_FX_RC4_PANEL = (Resolve-Path ../RC4-panel.html).Path
node --test pc/tests/pad-rc3.test.cjs
```

For the cross-version check, build the separate [D1 release](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-diag.1) and pass its simulator as a second argument to `node tools/test-rc3.cjs`. The test copies only virtual storage between instances. It verifies legacy preferences, a lighting edit, the D1 fallback and a rejected CRC. The [earlier design audition](pad-audition.md) still uses D1 as its optional reference.

### Hands-free pad tests

The camera-only page accepts the pinned D1, RC3 and RC4 simulators. The USB bench requires the exact RC4 module and verifies the connected Pro's full build ID. The bundler refuses to replace an existing file. These commands create two self-contained pages and exercise the simulator without accessing hardware.

```powershell
node tools/test-hands-free.cjs $env:LIVE_FX_WASM
python tools/bundle-pad-tests.py $env:LIVE_FX_WASM ../RC4-Auto.html --bench
python tools/bundle-pad-tests.py $env:LIVE_FX_WASM ../RC4-Camera.html
$env:LIVE_FX_CAMERA_TEST = '1'
$env:D1_AUTOMATIC_HTML = (Resolve-Path ../RC4-Camera.html).Path
$env:LIVE_FX_RC4_BENCH = (Resolve-Path ../RC4-Auto.html).Path
node --test pc/tests/rc4-optics.test.cjs pc/tests/pad-shift.test.cjs
node --test pc/tests/rc4-auto.test.cjs
```

Open the USB bench for the [full unattended sequence](pad-diagnostics.md#full-auto) after installation. Use the other page for the [camera-only workflow](pad-diagnostics.md#optional-camera-comparison). Neither page contains a firmware installer. The unbundled camera template also works for local video without the simulator.

The optional browser tests require Playwright and Chromium. They run against generated video and a simulated USB Pro. The default bench test checks a clean run, an injected green fault, a different build, cancellation and lost acknowledgments. Set `LIVE_FX_REAL_TIME` to `1` for a wall-clock run with a canvas video stream. Tests use synthetic inputs only.

To include the browser interaction test, make Playwright and its Chromium executable available and set `LIVE_FX_HTML` to the new HTML file. `LIVE_FX_CHROME` can select an existing Chromium executable. Tests needing an unavailable optional build are reported as skipped. For the editor alone, run `python tools/bundle.py ../Editor.html` without a simulator. Bundle generation refuses to overwrite an existing file.

## 5. Distribution and recovery

A private developer package is different from a redistributable firmware release. Supply the matching, complete application source, build and installation scripts, license text, notices, build identity and exact artifact checksums with any release. The upstream integrated packager also requires a stable, credential-free HTTPS link to the corresponding source archive. Do not treat the base OPEN repository alone as the source for Live FX.

The default development workflow stops before board access. Review [recovery and backups](factory.md) and [the acceptance checklist](spec.md) before arranging a physical test.
