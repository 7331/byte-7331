<div align="center">

<img src="images/byte.gif" width="432" alt="byte, a red portal with fangs, grins and drips blood">

# byte

**Share a text or an image for a while. No account needed.**

[byte.7331.org](https://byte.7331.org)

</div>

- **Links expire.** Text lasts a day to a year, images a minute to a year.
- **Burn after opening** deletes it the moment someone opens it.
- **Add a password** and your browser encrypts the text, so the server never sees it.
- **Edit or delete** your links from the browser that made them.
- **Photos lose their metadata** before they leave your browser.

The server is written in [Blood](https://github.com/anomalyco/blood), the page in React.

## Run it

You need Blood, Node, pnpm and Docker.

```sh
(cd frontend && pnpm install && pnpm build)
mkdir -p build && blood build paste_server.main -o build/paste_server
docker network create stack_web
docker compose up -d --build
```

It listens on 127.0.0.1:8102. Put a proxy in front that sets `X-Real-IP`.

## Code

```
main.blood     starts the server
pastes/        text
media/         images
site/          every address the server answers
shared/        what text and images both need
frontend/      the page
```

```sh
blood check && blood lint && blood test
(cd frontend && pnpm typecheck && pnpm lint && pnpm format:check)
```

## Credits

Stars from [ascii](https://github.com/bas3line/ascii), buttons and menus from [shadcn/ui](https://ui.shadcn.com).
Licenses: [`THIRD_PARTY.md`](THIRD_PARTY.md), [`ui/LICENSE.md`](frontend/src/components/ui/LICENSE.md).
