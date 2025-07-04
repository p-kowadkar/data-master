# In 2_embed.py
import pickle
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings

def embed_and_index():
    print("Loading chunks...")
    with open("chunks.pkl", "rb") as f:
        chunks = pickle.load(f)
    print(f"Loaded {len(chunks)} chunks.")

    print("Initializing embedding model...")
    embeddings = HuggingFaceEmbeddings(model_name="BAAI/bge-large-en-v1.5")

    print("Creating FAISS vector store...")
    vectorstore = FAISS.from_documents(chunks, embeddings)
    print("Vector store created.")

    print("Saving FAISS index...")
    vectorstore.save_local("faiss_index")
    print("FAISS index saved to 'faiss_index' directory.")

if __name__ == "__main__":
    embed_and_index()