const composeServer = require('./app.bun');

composeServer()
    .start()
    .then(() => {
        console.log(
            `objective-http server (src/bun) listening on port ${process.env.PORT ?? 3000}`,
        );
    })
    .catch((e) => {
        console.error(e);
        process.exit(1);
    });
