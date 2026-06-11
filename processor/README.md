# BHS PDF Search — Off-site OCR Processor

Runs on any machine with internet access and AWS credentials. Takes a yearbook
**folder of scanned page images** and writes a `metadata.json` (schema v2) into
that folder using AWS Textract. The folder (images + `metadata.json`) is then
copied onto the USB / Desktop `library/` for the offline reader app.

---

## Requirements

- Python 3.10+
- AWS account with the permission listed below

```
pip install -r requirements.txt
```

No S3 bucket is needed: page images are sent to Textract directly as bytes via
the synchronous `DetectDocumentText` API (images must be < 10 MB each — scans
are typically well under that).

---

## AWS IAM permission

The IAM user / role running the script needs only:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "TextractDetect",
      "Effect": "Allow",
      "Action": ["textract:DetectDocumentText"],
      "Resource": "*"
    }
  ]
}
```

**Credentials are never hardcoded.** The script uses the standard boto3
credential chain:
1. Environment variables (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`)
2. AWS credentials file (`~/.aws/credentials`)
3. IAM instance profile / ECS task role (when running on AWS)

---

## Environment variables

| Variable     | Required | Default     | Description                      |
|--------------|----------|-------------|----------------------------------|
| `AWS_REGION` | no       | `us-east-1` | AWS region for Textract          |

Standard AWS SDK env vars (`AWS_ACCESS_KEY_ID`, etc.) work as usual.

---

## What counts as a "yearbook"

A **yearbook folder** is any folder that directly contains page images
(`.jpg`, `.jpeg`, `.png`, `.tif`, `.tiff`). Images are processed in lexical
(reading) order, which keeps inserts correct
(`…013.jpg`, `…013a.jpg`, `…014.jpg`, `…014a.jpg`, `…015.jpg`).

---

## Usage

### One yearbook

```bash
python process_yearbook.py "/path/to/library/Willoria 1949-50"
# writes "/path/to/library/Willoria 1949-50/metadata.json"
```

### A whole library (every yearbook folder beneath a root)

```bash
python process_yearbook.py /path/to/library/
```

### Force reprocessing (ignore up-to-date metadata.json)

```bash
python process_yearbook.py /path/to/library/ --force
```

### Override title (single yearbook only) / region / verbose

```bash
python process_yearbook.py "/path/to/Willoria 1949-50" --title "Willoria — 1949-50"
python process_yearbook.py /path/to/library/ --region us-west-2 --verbose
```

---

## Resume / batch behavior

- A yearbook is skipped if its `metadata.json` exists **and is newer than every
  page image** in the folder.
- Use `--force` to reprocess regardless.
- A failure on one yearbook is logged and counted but does not abort the rest of
  the batch. The exit code is non-zero if any yearbook failed.

---

## Output format

`metadata.json` conforms to `schema.json` (JSON Schema draft 2020-12) and the
contract in `../docs/metadata-schema.md`:

```json
{
  "schemaVersion": 2,
  "title": "Willoria 1949-50",
  "pageCount": 37,
  "ocrEngine": "aws-textract",
  "processedAt": "2026-06-10T14:30:00Z",
  "pages": [
    { "page": 1, "image": "1949-50 000.jpg", "label": "000",
      "text": "Brooks High School\nClass of 1949\n...", "avgConfidence": 97.2 }
  ]
}
```

`title` defaults to the folder name; `label` is the last whitespace-separated
token of the image filename. A curator may edit `title` afterwards.

---

## Running tests

```bash
pip install -r requirements.txt
pytest tests/ -v
```

No real AWS calls are made — all Textract responses are mocked.
