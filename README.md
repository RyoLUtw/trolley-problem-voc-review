# Word on the Line

A client-only classroom vocabulary review game inspired by the two-track debate format of *Trial by Trolley*.

## Run locally

Open `index.html` directly, or serve the folder with any static server:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## AI judge modes

- **Copy prompt:** Copy the prepared setup into any generative AI, then record which track it selected.
- **API call:** Enter an OpenAI API key and model. The key is kept only in page memory and sent directly to the Responses API. For a public deployment, replace this browser call with a server-side proxy so users' keys are never exposed to client code.

No build step or package installation is required.
