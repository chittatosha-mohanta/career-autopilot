chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === "ping") respond({ ready: true });
});
