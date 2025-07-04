import os
import torch
from fastapi import FastAPI
from pydantic import BaseModel
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from openai import OpenAI
from dotenv import load_dotenv
from typing import Optional

# --- Load environment variables ---
load_dotenv()

# --- Initialize FastAPI app ---
app = FastAPI(
    title="DataMaster Knowledge API",
    description="An API to query the DataMaster knowledge base and generate answers."
)

# --- Determine device ---
device = "cuda" if torch.cuda.is_available() else "cpu"
print(f"Using device: {device}")

# --- Load the pre-built index and embedding model ---
print("Loading FAISS index and embedding model...")
embeddings = HuggingFaceEmbeddings(
    model_name="BAAI/bge-large-en-v1.5",
    model_kwargs={"device": device}
)
vectorstore = FAISS.load_local(
    "faiss_index",
    embeddings,
    allow_dangerous_deserialization=True
)
print("Vector store loaded.")

# --- Initialize OpenAI Client ---
try:
    openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    print("OpenAI client initialized.")
except Exception as e:
    print(f"Error initializing OpenAI client: {e}")
    openai_client = None

# --- Define the NEW request and response models ---
class ChatRequest(BaseModel):
    query: str
    retrieve_type: Optional[str] = None # Optional field for section type

class ChatResponse(BaseModel):
    answer: str
    retrieved_context: list[str]

# --- Define the Upgraded RAG Chat Endpoint ---
@app.post("/chat", response_model=ChatResponse)
def chat_with_rag(request: ChatRequest):
    if not openai_client:
        return {"answer": "OpenAI client is not configured. Check API key.", "retrieved_context": []}

    print(f"Received chat query: '{request.query}' with retrieve_type: '{request.retrieve_type}'")

    # --- Step 1: Configure the Retriever with Metadata Filter ---
    search_kwargs = {"k": 4}
    if request.retrieve_type:
        # If a retrieve_type is specified, add a metadata filter
        search_kwargs["filter"] = {"section_type": request.retrieve_type}
    
    retriever = vectorstore.as_retriever(search_kwargs=search_kwargs)

    # --- Step 2: Retrieve Context ---
    docs = retriever.invoke(request.query)
    retrieved_context = [doc.page_content for doc in docs]
    context_string = "\n\n---\n\n".join(retrieved_context)

    # Handle case where no context is found
    if not retrieved_context:
        answer = "I could not find any specific information for that query or filter in the provided documents."
        return {"answer": answer, "retrieved_context": []}

    # --- Step 3: Create Augmented Prompt ---
    augmented_prompt = f"""
    You are an expert AI assistant. Use ONLY the provided context to answer the user's question.
    If the context does not contain the answer, state that the information is not available.

    CONTEXT:
    {context_string}

    QUESTION: {request.query}

    ANSWER:
    """

    # --- Step 4: Call Generative LLM ---
    print("Sending augmented prompt to OpenAI...")
    try:
        response = openai_client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert assistant answering questions based only on the provided context."},
                {"role": "user", "content": augmented_prompt},
            ]
        )
        final_answer = response.choices[0].message.content
    except Exception as e:
        final_answer = f"Error calling OpenAI API: {e}"

    return {"answer": final_answer, "retrieved_context": retrieved_context}