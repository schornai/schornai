"""Validate the public specification against the OpenAPI 3.1 standard."""

import json
from pathlib import Path
import unittest

from openapi_spec_validator import OpenAPIV31SpecValidator


class OpenApiContractTest(unittest.TestCase):
    def test_published_document(self):
        path = Path(__file__).resolve().parents[1] / "apps/web/public/api/v1/openapi.json"
        spec = json.loads(path.read_text(encoding="utf-8"))
        OpenAPIV31SpecValidator(spec).validate()
