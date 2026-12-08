const composeServer = require('./app');

composeServer(require('node:http'))
    .start()
    .then(() => {
        console.log(
            `objective-http server (node:http) listening on port ${process.env.PORT ?? 3000}`,
        );
    })
    .catch((e) => {
        console.error(e);
        process.exit(1);
    });
