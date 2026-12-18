# ASCII Art Converter
official web https://ascii-converter-cj1hive.vercel.app/
A web app that turns any picture, video, or live webcam into ASCII art. Upload a file or start your camera, adjust the settings, and copy or download the result. It runs entirely in the browser, so your files are never uploaded anywhere.

Built with plain HTML, CSS, and JavaScript (ES modules). No frameworks or build tools.

## Features

- Choose an image or video from your computer, or drag and drop it
- Videos play as live ASCII, with a play/pause button and a progress bar
- Live webcam mode, drawn on the graphics card (WebGL) for the lowest possible delay
- Detects the connected cameras, lets you pick one, and remembers your choice (the ASCII Camera device is never used as the source)
- Mirror option and a Stream view that shows only the art, ready to share on Discord or OBS
- A Windows desktop app with a virtual camera, so Discord and other apps can show the ASCII picture as your camera (see below)
- Adjustable width from 20 to 200 characters
- Four character sets: Classic, Blocks, Minimal, and Detailed
- Color mode, where each character takes the color of its pixel
- Invert brightness
- Live character count (columns x rows = total)
- Copy the result as text
- Download as a `.txt` file or as a `.png` image (the PNG keeps the colors)
- Responsive layout for desktop, tablet, and phone
- Follows the system light or dark theme
- "Try a sample" button for a quick demo

## Get the app

Try the web version at [ascii-converter-with-color.vercel.app](https://ascii-converter-with-color.vercel.app/). To stream with it on Discord and other apps, use the Windows desktop app.

### Install the Windows desktop app

1. Download `ASCII-Camera-Setup.exe` from the [latest release](https://github.com/cj1hive/ascii-converter/releases/latest), or use the **Download for Windows** button on the website.
2. Run it. Windows asks for administrator permission, because the installer adds the **ASCII Camera** device to your PC. The installer is not code-signed, so SmartScreen may warn you: choose **More info**, then **Run anyway**.
3. Open ASCII Camera and click **Use webcam**. In Discord, open User Settings, Voice & Video, and choose **ASCII Camera** as your camera. If it is not listed, restart Discord.

### Run it from the repository

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org).

```bash
git clone https://github.com/cj1hive/ascii-converter.git
cd ascii-converter/desktop
npm install
npm start
```

This opens the desktop app with the live preview. The **ASCII Camera** device needs its driver as well, which the installer normally adds. To add it when running from the repository:

1. Install the [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/) with the **Desktop development with C++** workload.
2. Open **Developer PowerShell for VS** in the repository folder and run `./desktop/scripts/build-softcam.ps1`. This builds the driver into `desktop/vcam`.
3. Open **Command Prompt as administrator** and register it, using the full path to your copy:
   ```
   regsvr32 "C:\path\to\ascii-converter\desktop\vcam\x64\softcam.dll"
   ```
4. Run `npm start` again. To remove the device later, run the same command with `/u` after `regsvr32`.

### Build the installer yourself

Fork the repository, push a tag such as `v1.0.0`, and the included GitHub Actions workflow builds the installer for you. See "Building the installer" below for the details, or run the web version locally as described next.

## Run the web version locally

The app uses ES modules, which browsers will not load from a `file://` path. Opening `index.html` by double-clicking will show a blank page. Serve the folder instead:

```bash
# Option 1: Node.js
npx serve

# Option 2: Python
python -m http.server 8000
```

Then open the address it prints (for example `http://localhost:3000` or `http://localhost:8000`).

You can also use the Live Server extension in VS Code.

## Project structure

```
ascii-converter/
  index.html          page structure
  css/
    style.css         layout, theme, and responsive styles
  js/
    main.js           entry point, connects the controls to the converter
    converter.js      turns pixels into characters
    mediaLoader.js    loads image and video files, creates the sample image
    camera.js         starts and stops the webcam
    gpuRenderer.js    live video to ASCII on the GPU (WebGL shader)
    exporter.js       draws the result onto a canvas to export a PNG
    ui.js             reads the controls and updates the page
    config.js         character sets and the character aspect ratio
    virtualCamera.js  sends frames to the Windows virtual camera (desktop app)
  desktop/            the Windows desktop app (Electron wrapper)
  .github/workflows/  builds the Windows installer on GitHub
```

Each module has one job. `converter.js` does not touch the page, and `ui.js` does not know how the conversion works.

## How it works

1. The image is drawn onto a small hidden `<canvas>`. The canvas is as wide as the number of characters you chose.
2. `getImageData` reads the red, green, blue, and alpha values of every pixel.
3. Each pixel's brightness is calculated with `0.299 * r + 0.587 * g + 0.114 * b`, which matches how the human eye sees brightness.
4. The brightness picks a character from the chosen set. Dark pixels get dense characters like `@`, and light pixels get sparse ones like `.`.
5. The characters are shown in a `<pre>` element. The font size is measured and scaled so the art always fills the panel.

Characters are taller than they are wide, so the converter uses fewer rows than columns to keep the picture in proportion.

### Videos

A video is loaded into a hidden `<video>` element and muted, so browsers allow it to start automatically. The webcam works the same way, with the camera stream as the video source.

### Low delay

Live sources use a WebGL shader (`gpuRenderer.js`). Each frame goes straight to the graphics card, which picks a character for every cell and draws it, so nothing is read back into JavaScript. A few other choices keep the delay down:

- Frames are drawn with `requestVideoFrameCallback`, as soon as the camera delivers them, instead of on a fixed timer.
- The canvas is created with `desynchronized: true`, so it does not wait for the page compositor.
- The camera is asked for a small picture at a high frame rate (640 px wide, up to 60 fps), which is plenty for ASCII.

If WebGL is not available, the app falls back to the slower text version (`converter.js`), limited to about 20 frames per second.

Copying and downloading use a fresh conversion of the frame that is on screen at that moment.

## Desktop app (for streaming)

The `desktop/` folder wraps the web app in an Electron window called **ASCII Camera**. Compared with a browser tab it:

- adds a **virtual camera**, so Discord, OBS, Zoom and similar apps list a camera called "ASCII Camera" and show the live ASCII picture
- keeps rendering at full speed when the window is covered or in the background (browsers slow tabs down)
- has a fixed window title, so it is easy to find when sharing a window
- has no browser toolbar, and F11 toggles full screen

### How the virtual camera works

Windows only lists a camera if a driver registers it, and a normal program cannot do that by itself. The app uses [softcam](https://github.com/tshino/softcam) (MIT license), a small DirectShow driver made for this. The installer registers it, and the app sends it frames:

1. The ASCII picture is drawn on the GPU (`gpuRenderer.js`).
2. `virtualCamera.js` copies each frame into a 1280 x 720 picture, in the blue-green-red order the driver expects (up to 30 frames per second).
3. The frame goes to the main process (`preload.js`, `main.js`), and `vcam.js` hands it to `softcam.dll` through [koffi](https://koffi.dev). The driver is created with a frame rate of 0, so every frame is delivered immediately.

The installer adds the device to Windows once, and it stays in the camera list. It shows the ASCII picture whenever the app is running with the webcam on, and a blank picture otherwise. Windows does not allow a camera to appear and disappear on demand.

Before building, `desktop/scripts/patch-softcam.js` renames the driver from "DirectShow Softcam" to "ASCII Camera" and gives it its own ID, so it does not clash with other apps that use softcam.

Only one softcam camera can exist at a time. If starting it fails, another program is probably using it.

### Using it on Discord

1. Install and open ASCII Camera, then click **Use webcam**.
2. The app turns on the **ASCII Camera** device by itself. (The **Start/Stop virtual camera** button switches it off and on.)
3. In Discord, open **User Settings, Voice & Video** and choose **ASCII Camera** as your camera. If it is missing from the list, restart Discord.

If you prefer not to use the virtual camera, click **Stream view** and share the "ASCII Camera" window with **Share Your Screen**.

### Supported systems

| System | Virtual camera |
| --- | --- |
| Windows 10 and 11, 64-bit | Supported. This is what the installer is built for. |
| macOS | Not included. It needs a CoreMediaIO camera extension, a system extension that must be built with Xcode, signed and notarized with an Apple Developer account, and approved by the user in System Settings. |
| Linux | Not included. It needs the `v4l2loopback` kernel module (installed with root permission), with frames written to its video device. |

On macOS and Linux the app still opens and shows the live preview, and it says "The virtual camera only works on Windows."

### What the installer adds, and why

A browser or a normal program cannot add a camera to the operating system. Windows lists a camera only when a driver registers it. The installer therefore adds these Windows components:

- **Administrator permission.** Windows shows a permission prompt (UAC), because registering a camera changes machine-wide settings (the registry under `HKEY_LOCAL_MACHINE`). Without it, the ASCII Camera device cannot be added.
- **The ASCII Camera driver (`softcam.dll`).** A small user-mode DirectShow video source, built from softcam and renamed. It is copied next to the app (`resources\softcam`) and registered with `regsvr32`, in a 64-bit and a 32-bit version so that apps of both kinds can see it. It is not a kernel driver, so it needs no reboot and no driver-signing certificate. It is built with the C++ runtime inside the DLL, so the Visual C++ Redistributable is not needed.
- **If registering fails,** the installer shows a message and the app still works as a preview. The app also checks, once the camera is on, that Windows lists "ASCII Camera", and tells you if it does not.
- **Uninstalling** removes the registration, so the device disappears from the camera list.

Two Windows settings can still block the cameras (Settings, Privacy & security, Camera): **Camera access** and **Let desktop apps access your camera** must be on, for ASCII Camera and for Discord.

### Starting and stopping

- **Use webcam** opens the camera chosen in the list and turns ASCII Camera on.
- **Stop virtual camera** turns off only the ASCII Camera device. Apps that were using it see no signal, and the webcam keeps feeding the preview.
- **Stop webcam** (the same button) releases the physical camera, so its light goes out and other apps can use it again. It also turns off ASCII Camera.
- Choosing another camera releases the old one first. Closing the app releases everything.

### Building the installer

The installer must be built on Windows, because it includes the virtual camera driver. The easiest way is the included GitHub Actions workflow (`.github/workflows/build-desktop.yml`), which builds everything on a Windows machine for you:

1. Push this project to GitHub.
2. Create and push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. Wait a few minutes. The workflow builds the driver (`desktop/scripts/build-softcam.ps1`), builds the installer, and attaches `ASCII-Camera-Setup.exe` to a GitHub Release.
4. The download button on the website points to `releases/latest/download/ASCII-Camera-Setup.exe`, which always gives the newest release. If you built from a fork, change that link (and the GitHub link) in `index.html` to your own repository.

You can also run the workflow by hand from the Actions tab and download the installer from the run.

To build on your own PC instead, install Node.js, Git, and Visual Studio's C++ build tools, then:

```bash
powershell -File desktop/scripts/build-softcam.ps1
cd desktop
npm install
npm start        # run the app to test it
npm run dist     # build the installer in desktop/dist
```

Notes:

- The installer asks for administrator permission, because registering the virtual camera needs it.
- The installer is not code-signed, so Windows SmartScreen may show a "Windows protected your PC" warning. Choose **More info, then Run anyway**. Removing the warning needs a paid code-signing certificate.
- The website does not need the `desktop/` folder, so `.vercelignore` leaves it out of the Vercel deployment.

## Customize

- **Add a character set:** add an entry in `js/config.js` (ordered from dark to light) and a matching `<option>` in `index.html`.
- **Change the colors:** edit the variables at the top of `css/style.css`.
- **Change the picture proportions:** adjust `CHAR_ASPECT` in `js/config.js`.

## Browser support

Works in current versions of Chrome, Edge, Firefox, and Safari.

## License

MIT. You are free to use, change and share the code. See the [LICENSE](LICENSE) file.

## Credits

- [softcam](https://github.com/tshino/softcam) by tshino (MIT license): the virtual camera driver
- [koffi](https://koffi.dev): calls the driver from JavaScript
- [Electron](https://www.electronjs.org): the desktop app
