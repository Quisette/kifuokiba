import { createApp } from "vue";
import App from "./App.vue";
import "@fontsource/zen-kaku-gothic-new/400.css";
import "@fontsource/zen-kaku-gothic-new/500.css";
import "@fontsource/zen-kaku-gothic-new/700.css";
import "@fontsource/zen-kaku-gothic-new/900.css";
import "./styles.css";
import { connectEvents } from "./api";
import "./theme";

connectEvents();
createApp(App).mount("#app");
