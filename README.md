# Drawer Forge

[Open the editor](https://xsharov.github.io/drawer-forge/) · [Русская версия](https://xsharov.github.io/drawer-forge/ru.html) · [Hugging Face Space](https://huggingface.co/spaces/xsharov/drawer-forge)

Design a drawer insert around your tools and the size of your printer. Drag a divider, check the clear dimensions inside each bin, then download a set of STL files that fits your print bed.

![Drawer Forge showing the 19-bin layout and its dovetail joint](examples/editor.png)

## From measurements to a printable layout

1. Measure the inside of the drawer. Enter its width across the front, depth from front to back and available height. The bottom of the drawing faces you.
2. Open **Clearance and printing**. Enter the **total** clearance along each axis and the usable side of your square print bed. For a rectangular bed, use the shorter side. Leave room for a brim if you use one.
3. Start with a blank tray or the 5-bin or 19-bin layout. Choose **Vertical** or **Horizontal**, then click inside a bin. Use **Select** to drag an existing divider or enter its position in millimeters.
4. Switch to **3D → Explode parts** to see how the trays come apart. Internal intersections stay square. Only the four outer corners of the insert are rounded, and finger cutouts face the drawer front.
5. Choose **Export → Printable parts · ZIP**. Print the fit samples first when the archive includes a Test folder. Adjust joint clearance and export again if the fit is too tight or loose.

A tray that fits prints in one piece. Larger trays split along dividers first, with 0.5 mm between adjacent trays. Only an oversized bin gets dovetail joints. **Always print separately** keeps sections removable even if they would fit together.

## Example print

<img src="examples/printed-drawer.png" alt="An earlier orange insert installed in a drawer, with a scraper in the long right-hand bin" width="420">

This earlier print shows how the joints fit together. Its internal finger cutouts predate the change to straight divider tops. The separate [Bambu Studio example](examples/s.3mf) contains seven parts on three plates. It retains its original geometry and a P1S printer profile. Check the selected printer, material and plate before slicing.

| Example | Contents |
| --- | --- |
| [5 bins](examples/Organizer-5.zip) | A full-width front bin, a long side bin and three shorter bins |
| [19 bins](examples/Organizer-19.zip) | Twelve shallow bins for small parts, six larger bins and a full-width front bin |

The starter drawer measures 309 × 383 × 86 mm. Subtracting 4 mm of width clearance and 7 mm of depth clearance gives a 305 × 376 mm footprint. The tallest tray is 64 mm. The default bed is 245 × 245 mm.

## Printing and assembly

- Print base down at 100% scale. Start with a 0.4 mm nozzle, 0.2 mm layers and four walls. The models are designed to print without supports.
- Match the numbered parts to `assembly.svg`. Lower the dovetail tabs into the matching slots on a flat surface. The default joint clearance is 0.3 mm. Empty split trays before lifting them.
- Use the JSON export to move a design between devices. The app saves the last layout in the current browser when local storage is available. The SVG export shows dimensions. The uncut STL is useful for inspecting the entire assembly.

## Run locally

Download [index.html](https://raw.githubusercontent.com/xsharov/drawer-forge/main/index.html) and open it in a modern browser. For the Russian interface, keep [ru.html](https://raw.githubusercontent.com/xsharov/drawer-forge/main/ru.html) beside it. Both files include the geometry engine. Layouts and meshes are generated locally in the browser.

To rebuild from source, run `node build.mjs` with Node.js 24. Run `node test.mjs` to check layout rules, joint clearances and mesh topology. No package install is required.

The bundled [Manifold](https://github.com/elalish/manifold) geometry engine is version 3.3.2 and is distributed under the [Apache License 2.0](vendor/LICENSE).
