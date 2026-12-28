# Offline Pro distribution

The manufacturer’s workbench runs locally. Only the workbench can install firmware. The silent performance panel uses the same simulator module as the editor. The player’s card, handbook and shortcut sheet need no device permissions.

## Rebuild the release kit

Use Python 3.10 or later, ReportLab and pypdf. Start with a completed [reference Pro build](../docs/build.md) and the [matching source ZIP](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/SMK37-Live-FX-RC5-corresponding-source.zip). From the repository root, choose a new output directory outside the build tree.

```powershell
python packaging/kit.py ../pro-live ../SMK37-Live-FX-RC5-corresponding-source.zip ../pro-download
```

The builder validates the RC5 Pro hashes, the embedded update, source URL, WebAssembly and 178 input files. It generates both guides, the printable card, the performance panel and the editor. It copies the complete workbench, source, applicable notices and four example profiles. It then verifies the ZIP entry by entry and writes separate SHA-256 manifests for the downloads and the extracted files.

The PDF renderer and compression library can affect the outer ZIP digest. The reference firmware, workbench and simulator must still match the pinned values. The builder does not connect to a Pro or publish a release.

To preview just the printable card and handbook, choose new output paths.

```powershell
python packaging/guides.py ../guide-preview
python packaging/card.py ../guide-preview/Live-FX-RC5-Shortcuts.pdf
```

The quick-start page also links to the other files in the complete kit. The HTML renderer supports the trusted Markdown subset used in this repository. Only the full kit supplies all linked downloads.

For a modified release, review the [build and licensing requirements](../docs/build.md), provide the actual corresponding source, and update the reviewed digests and release references. Verify that the exact source URL is publicly accessible before distributing the workbench.

## Check startup with saved settings

Run the following command using Node.js. The first file must be the RC5 simulator. Optionally add the paths of older trusted Pro simulator files to exercise their settings layouts.

```powershell
node packaging/test-startup.cjs ../pro-live/build/web/simulator.wasm
```

Each input is tested from six starting states. The test changes a program and octave, visits a screen or mode, and lets delayed writes complete. It copies only the in-memory user storage to RC5. Across two virtual starts it checks that PATCH is on, A01 is selected, recording and playback are stopped, SEMI is zero, the guide is closed and storage is unchanged. No MIDI device is opened.
