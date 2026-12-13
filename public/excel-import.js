window.MitagiImport = {
  parsePaste(text) {
    const lines = text.split(/\r?\n/);
    const result = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^(codigo|código|student_code|full_name|apellidos y nombres)/i.test(trimmed)) continue;
      let parts = trimmed.split(/\t/).map(p => p.trim());
      if (parts.length < 2) {
        parts = trimmed.split(/[,;]/).map(p => p.trim());
      }
      if (parts.length >= 2) {
        const student_code = parts[0];
        const full_name = parts.slice(1).join(' ').trim();
        result.push({ student_code, full_name });
      }
    }
    return result;
  },
  uploadXlsx(courseId, file) {
    if (!(file instanceof File)) throw new Error('file must be a File object');
    if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Only .xlsx files are allowed');
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) throw new Error('File size exceeds 5MB limit');
    const form = new FormData();
    form.append('file', file);
    return fetch(`/api/courses/${courseId}/import-xlsx`, {
      method: 'POST',
      body: form,
      credentials: 'include'
    })
      .then(resp => {
        if (!resp.ok) throw new Error('Import failed');
        return resp.json();
      });
  }
};
