// WEB: opens the browser's file chooser. Only the file name is read; nothing is uploaded.
export const pickFile = () =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx';
    input.style.display = 'none';
    input.setAttribute('data-testid', 'file-input');
    input.onchange = () => { resolve(input.files[0] ? input.files[0].name : null); input.remove(); };
    input.oncancel = () => { resolve(null); input.remove(); };
    document.body.appendChild(input);
    input.click();
  });
