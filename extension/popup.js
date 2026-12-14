document.querySelector("#check").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const status = document.querySelector("output");
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "ping" });
    status.textContent = "Ready";
  } catch {
    status.textContent = "Open a supported job site";
  }
};
