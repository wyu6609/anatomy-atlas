# Anatomy Atlas

Explore 11 body systems on interactive adult male and female models. Start with the skin, reveal the full musculature or open a cutaway. Use **Explode** to separate structures and **Assemble** to return them to the body.

[Open the atlas](https://wyu6609.github.io/anatomy-atlas/) · [Exploded view](https://wyu6609.github.io/anatomy-atlas/?exploded) · [Chest motion](https://wyu6609.github.io/anatomy-atlas/?layer=cutaway&motion&speed=0.5)

## Explore

- Drag to rotate. Scroll or pinch to zoom. Use two fingers or the right mouse button to pan.
- Select a label or press `/` to search. On a phone, tap the title below the model for details.
- Tap **Play** for breathing, heartbeat or elbow flexion. Change the playback rate to half or quarter speed, or pause to study a pose.
- Open the reproductive system on the [female](https://wyu6609.github.io/anatomy-atlas/?sex=female&system=reproductive) or [male](https://wyu6609.github.io/anatomy-atlas/?sex=male&system=reproductive) model. Select any labeled structure for details.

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
