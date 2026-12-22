import fitz  # PyMuPDF

"""
Extract text and page information from a PDF file.

Returns:
  {
    "text": "Full extracted text...",
    "pages": [
      { "pageNumber": 1, "text": "Content from page one..." }
    ],
    "pageCount": 2
  }
"""


def extract_pdf(file_path: str) -> dict:
    doc = fitz.open(file_path)
    pages = []
    full_text_parts = []

    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text()
        pages.append({
            "pageNumber": page_num + 1,
            "text": text,
        })
        full_text_parts.append(text)

    doc.close()

    return {
        "text": "\n\n".join(full_text_parts),
        "pages": pages,
        "pageCount": len(pages),
    }
