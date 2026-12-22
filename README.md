# Anatomy Atlas

Explore 11 body systems on interactive male and female 3D models. Separate structures with **Explode**, combine systems, or isolate an organ to learn what it does.

[Open the atlas](https://wyu6609.github.io/anatomy-atlas/) · [Exploded view](https://wyu6609.github.io/anatomy-atlas/?exploded) · [Explore the nervous system](https://wyu6609.github.io/anatomy-atlas/?sex=female&system=nervous)

## Explore

- Drag to rotate. Scroll or pinch to zoom. Use two fingers or the right mouse button to pan.
- Select a label or press `/` to search. On a phone, tap the title below the model for details.
- Play a motion study for breathing, heartbeat or elbow flexion. Guided sequences highlight pathways such as digestion and nerve signaling.

The atlas runs in a WebGL 2 browser. It loads each model on demand.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm test` to check both models and their lessons. Use `npm run build` and `npm run preview` to test the production site. GitHub Actions builds and deploys pushes to `main` to GitHub Pages.

## Models and scope

The models use metres in 3D space. The viewer fits them to the screen and includes a scale bar. These are example adult bodies. Some structures are grouped, simplified or omitted. The motion studies and exploded positions are illustrations for learning. The atlas is unsuitable for diagnosis or clinical measurements.

Built with Three.js and [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d). See [model credits and adaptations](MODEL-CREDITS.md) and [software licenses](public/third-party.txt). Further reading is available under **Sources & credits** in the app.
