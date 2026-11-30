# Asset conventions and licenses

The project generates the atrium geometry, storefronts and glazing. The project-authored stone pier module was modeled in Blender 4.5.17 LTS using `assets/source/build_pier.py`. Its editable Blender source and GLB interchange export are stored in `assets/source/`. The browser uses the matching generated mesh in `src/rendering/assets/storefront-pier.js`. The original foundation fixture is retained in the Phase 01 recovery bundle.

| Web finish | Source and creator | License and web adaptation |
| --- | --- | --- |
| Ivory-tinted marble | [Marble 012](https://ambientcg.com/view?id=Marble012), ambientCG/Lennart Demes, 2K JPG | CC0. Base color resized to 1536 px, OpenGL normal to 1024 px and roughness packed into a 512 px texture. Ivory tint applied in the material. |
| Travertine | [Travertine 001](https://ambientcg.com/view?id=Travertine001), ambientCG/Lennart Demes, 2K JPG | CC0. Base color and OpenGL normal resized to 1024 px and AO and roughness packed into a 512 px texture. |
| Walnut | [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer), Jenelle van Heerden/Poly Haven, 2K Blender archive | CC0. Diffuse and OpenGL normal converted to 1024 px JPG. AO and roughness packed into a 512 px texture. |
| Champagne bronze | [Metal 012](https://ambientcg.com/view?id=Metal012), ambientCG/Lennart Demes, 2K JPG | CC0. Uses resized brushed-metal normal, roughness and metalness at 512 px. The project sets the bronze color. |

The atlased floor irradiance and atrium reflection probe are Blender Cycles outputs derived from the project geometry and the materials above.

The browser prefers measured WebP derivatives of the travertine and walnut base colors. The original JPG adaptations remain available as fallbacks. `assets/source/compress_albedo.py` reproduces the derivatives and checks their decoded pixel error against the JPG sources.

The public benches, planters, foliage and wayfinding are original project geometry and lettering. The public-area finishes reuse the licensed wood, stone and metal material maps above. No third-party furniture or botanical models are bundled.

Production architecture should keep editable source under `assets/source/` and web-ready files under `public/assets/`, organized by building subsystem. Use meters and align exports with `src/layout/building.ts`. Record creator, source URL, license, version and modifications here before adding a third-party asset. Confirm commercial web redistribution rights for every downloadable runtime file.

Three.js r170 is distributed as an unmodified minified module with the upstream MIT license at `dist/vendor/three.LICENSE`. [Three.js r170](https://github.com/mrdoob/three.js/tree/r170)
