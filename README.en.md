# MonoLog Personal Collection OS

[日本語](README.md) · [Development guide](AGENTS.md)

Search your collection, mark what you want next and keep a dated history of purchases, use and maintenance. Books, movies, music, games and other objects share the same catalog.

![Fictional shelf with an owned book rated four, a high-priority wishlist game and a borrowed movie tagged sci-fi](docs/shelf.svg)

## Explore without an account

From the repository root, use Node.js 24 in a POSIX shell. Leave AI and Supabase settings unset.

```sh
npm ci
NEXT_PUBLIC_MONOLOG_DATA_SOURCE=mock npm run dev
```

Open http://localhost:3000 and check for the **ダミーデータで動作中** banner. The illustration uses invented items separate from the bundled samples. Try adding **Moss Circuit** as a game on your wishlist, set its priority to high, then search for its name. Add **Paper Comet** as an owned book and give it a rating of four.

Mock data lives in server memory. Restarting resets changes, including uploads. Keep the demo local and use fictional entries only. It cannot verify database permissions or persistent storage.

## Persistent setup and limits

For a separate Supabase project, apply the [migrations](supabase/migrations) in filename order. Copy `.env.example` to `.env.local`, set the project URL and publishable key, unset the mock flag and restart. See the [Japanese setup guide](README.md) for email redirects and verification commands.

Image access uses a private storage bucket and signed URLs. Optional photo suggestions require separate AI configuration and can send image data to the configured provider. Leave AI disabled for a local walkthrough. Suggestions require human selection and saving.

[Apache 2.0](LICENSE)
