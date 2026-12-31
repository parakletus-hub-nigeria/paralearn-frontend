/**
 * The violet line under the header shows progress instead of a scrollbar. This
 * is a tag inside the page, gone when you leave it, because the same rule written
 * as `html:has(.pl-home)` made browsers restyle everything on each text change.
 */
export default function NoScrollbar() {
  return <style>{"html,body{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}"}</style>;
}
