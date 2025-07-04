import os
import pickle
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.docstore.document import Document

def create_structured_chunks():
    """
    Loads markdown files, splits them by section headers,
    and creates chunks with metadata.
    """
    source_directory = 'volumes/'
    all_chunks = []
    
    print("Starting structured ingestion...")
    
    # Iterate through all .md files in the source directory
    for filename in os.listdir(source_directory):
        if not filename.endswith(".md"):
            continue
            
        filepath = os.path.join(source_directory, filename)
        with open(filepath, 'r', encoding='utf-8') as f:
            file_content = f.read()
            
        print(f"Processing file: {filename}")
        
        # Split the document by '##' headers
        # The first part is the intro before any '##'
        sections = file_content.split('\n## ')
        
        # Handle the intro part
        intro_content = sections[0]
        # Further split the intro content if it's large
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        intro_chunks = text_splitter.split_text(intro_content)
        
        for chunk in intro_chunks:
            # Create Document objects with metadata
            all_chunks.append(Document(
                page_content=chunk, 
                metadata={"source": filename, "section_type": "Introduction"}
            ))
            
        # Handle the sections after '##'
        for section in sections[1:]:
            try:
                # The section title is the first line
                section_title = section.split('\n', 1)[0].strip()
                section_content = section.split('\n', 1)[1].strip()
                
                # Split the section content into chunks
                section_chunks = text_splitter.split_text(section_content)
                
                for chunk in section_chunks:
                    all_chunks.append(Document(
                        page_content=chunk, 
                        metadata={"source": filename, "section_type": section_title}
                    ))
            except IndexError:
                # This can happen if a section is empty
                print(f"  Skipping an empty or malformed section in {filename}")
                continue

    print(f"\nCreated {len(all_chunks)} structured chunks.")
    
    print("Saving structured chunks...")
    with open("chunks.pkl", "wb") as f:
        pickle.dump(all_chunks, f)
    print("Structured chunks saved to chunks.pkl.")

if __name__ == "__main__":
    create_structured_chunks()