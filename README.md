# ASCII Art Converter

A web app that turns any picture into ASCII art. Upload an image, adjust the settings, and copy or download the result. It runs entirely in the browser, so your images are never uploaded anywhere.

Built with plain HTML, CSS, and JavaScript (ES modules). No frameworks or build tools.

You can try it online https://ascii-converter-with-color.vercel.app/

## Features

- Choose an image from your computer or drag and drop it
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

## Run it locally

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
    imageLoader.js    loads image files and creates the sample image
    exporter.js       draws the result onto a canvas to export a PNG
    ui.js             reads the controls and updates the page
    config.js         character sets and the character aspect ratio
```

Each module has one job. `converter.js` does not touch the page, and `ui.js` does not know how the conversion works.

## How it works

1. The image is drawn onto a small hidden `<canvas>`. The canvas is as wide as the number of characters you chose.
2. `getImageData` reads the red, green, blue, and alpha values of every pixel.
3. Each pixel's brightness is calculated with `0.299 * r + 0.587 * g + 0.114 * b`, which matches how the human eye sees brightness.
4. The brightness picks a character from the chosen set. Dark pixels get dense characters like `@`, and light pixels get sparse ones like `.`.
5. The characters are shown in a `<pre>` element. The font size is measured and scaled so the art always fills the panel.

Characters are taller than they are wide, so the converter uses fewer rows than columns to keep the picture in proportion.

## Customize

- **Add a character set:** add an entry in `js/config.js` (ordered from dark to light) and a matching `<option>` in `index.html`.
- **Change the colors:** edit the variables at the top of `css/style.css`.
- **Change the picture proportions:** adjust `CHAR_ASPECT` in `js/config.js`.

## Browser support

Works in current versions of Chrome, Edge, Firefox, and Safari.
