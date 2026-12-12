from fastapi.testclient import TestClient
from app.services.crypto import encrypt_api_key, decrypt_api_key


def test_health_check(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "geminigpt-backend"


def test_crypto_isolation():
    secret = "sk-proj-super-secret-openai-key-12345"
    master = "master-encryption-passphrase"
    ciphertext = encrypt_api_key(secret, master)
    assert ciphertext != secret

    decrypted = decrypt_api_key(ciphertext, master)
    assert decrypted == secret
