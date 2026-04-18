type DownloadOptions = {
    revokeAfter?: boolean;
    openInNewTab?: boolean;
};

export const triggerDownload = (
    href: string,
    filename: string,
    options: DownloadOptions = {},
): void => {
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    if (options.openInNewTab) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (options.revokeAfter) {
        URL.revokeObjectURL(href);
    }
};
