// Gives the virtual camera its own name and ID before it is built.
// Without this it shows up as "DirectShow Softcam" and shares its ID with every other
// app that uses softcam. Usage: node patch-softcam.js <folder with the softcam source>
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root) {
  console.error('Usage: node patch-softcam.js <softcam folder>');
  process.exit(1);
}

const OLD_NAME = 'DirectShow Softcam';
const NEW_NAME = 'ASCII Camera'; // the name apps like Discord show in their camera list

// Our own ID, so we do not clash with other softcam apps on the same PC
// {B4DD7B26-E6A3-4A4B-936D-7CDCBD058BA6}
const NEW_GUID =
  'DEFINE_GUID(CLSID_DShowSoftcam,\n' +
  '0xb4dd7b26, 0xe6a3, 0x4a4b, 0x93, 0x6d, 0x7c, 0xdc, 0xbd, 0x05, 0x8b, 0xa6);';

function patch(relativePath, steps) {
  const file = path.join(root, relativePath);
  let text = fs.readFileSync(file, 'utf8');
  for (const [find, replacement] of steps) {
    if (!find.test(text)) throw new Error(`Could not patch ${relativePath}: ${find} was not found`);
    text = text.replace(find, replacement);
  }
  fs.writeFileSync(file, text);
  console.log('Patched', relativePath);
}

const everyName = [new RegExp(OLD_NAME, 'g'), NEW_NAME];

// The name in the camera list, and the ID
patch('src/softcam/softcam.cpp', [
  everyName,
  [/\/\/ \{AEF3B972-5FA5-4647-9571-358EB472BC9E\}/, '// {B4DD7B26-E6A3-4A4B-936D-7CDCBD058BA6}'],
  [/DEFINE_GUID\(CLSID_DShowSoftcam,[^;]*;/, NEW_GUID],
]);

// The filter and pin names inside the driver
patch('src/softcamcore/DShowSoftcam.cpp', [everyName]);

// The names the app and the driver use to share frames
patch('src/softcamcore/FrameBuffer.cpp', [everyName]);

// Link the C++ runtime into the DLL (/MT). Without this the driver needs the
// "Visual C++ Redistributable" on the PC, and registering it fails on PCs that lack it.
let staticRuntimeFiles = 0;
(function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { scan(full); continue; }
    if (!entry.name.endsWith('.vcxproj')) continue;

    // Every Release settings group (there can be other settings before the compiler's)
    const releaseGroup = /<ItemDefinitionGroup Condition="[^"]*Release[^"]*">[\s\S]*?<\/ItemDefinitionGroup>/g;
    let text = fs.readFileSync(full, 'utf8');
    let groups = 0;
    text = text.replace(releaseGroup, (group) => {
      if (!/<ClCompile>/.test(group)) return group;
      groups++;
      if (/<RuntimeLibrary>/.test(group)) {
        return group.replace(/<RuntimeLibrary>[^<]*<\/RuntimeLibrary>/, '<RuntimeLibrary>MultiThreaded</RuntimeLibrary>');
      }
      return group.replace('<ClCompile>', '<ClCompile>\n      <RuntimeLibrary>MultiThreaded</RuntimeLibrary>');
    });
    if (groups > 0) {
      fs.writeFileSync(full, text);
      staticRuntimeFiles++;
    }
  }
})(path.join(root, 'src'));
if (staticRuntimeFiles === 0) throw new Error('Could not switch to the static C++ runtime');
console.log(`Static C++ runtime set in ${staticRuntimeFiles} project files.`);

// Make sure the old name is gone everywhere in the code
const left = [];
(function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(full);
    else if (/\.(cpp|h)$/.test(entry.name) && fs.readFileSync(full, 'utf8').includes(OLD_NAME)) left.push(full);
  }
})(path.join(root, 'src'));
if (left.length) throw new Error('The old name is still in: ' + left.join(', '));
console.log(`The virtual camera will be called "${NEW_NAME}".`);
