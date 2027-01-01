import { Button } from "@f0rbit/ui";
import { createComponent, render } from "@solidjs/web";

const root = document.querySelector("#root");

if (root) render(() => createComponent(Button, { variant: "primary", children: "Save" }), root);
