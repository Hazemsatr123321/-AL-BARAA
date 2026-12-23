/** Remove anything executable from editor HTML (pasted content, saved drafts): scripts, frames, event handlers, javascript: links. */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,svg,math").forEach((n) => n.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const a of Array.from(el.attributes)) {
      const n = a.name.toLowerCase();
      if (n.startsWith("on") || n === "srcdoc" || ((n === "href" || n === "src" || n === "xlink:href") && /^\s*(javascript|vbscript):/i.test(a.value)) || (n === "src" && /^\s*data:(?!image\/(png|jpeg|jpg|gif|webp))/i.test(a.value))) el.removeAttribute(a.name);
    }
    el.removeAttribute("class");
  });
  return doc.body.innerHTML;
}
