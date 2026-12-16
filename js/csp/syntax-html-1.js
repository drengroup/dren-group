  if (typeof Sentry !== 'undefined') {
    Sentry.init({
      dsn: "https://1bb48d610fc0a092b2de760602a98400@o4511117084196864.ingest.us.sentry.io/4511462484148224",
      release: "dren-group@" + (document.documentElement.getAttribute('data-build') || 'live'),
      environment: "production",
      tracesSampleRate: 0.1,
      sendDefaultPii: false,
      beforeSend: function(event) {
        if (event.request && event.request.cookies) delete event.request.cookies;
        return event;
      }
    });
  }
