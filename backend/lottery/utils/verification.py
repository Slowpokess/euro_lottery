"""
Draw Verification System

Provides cryptographic verification of lottery draws for transparency and audit.
"""
import hashlib
import hmac
import json
import logging
from typing import Dict, Any, Optional
from datetime import datetime

logger = logging.getLogger(__name__)


class DrawVerification:
    """
    Handles verification of lottery draw results.

    Provides:
    - Hash generation for draw results
    - Hash verification for audit
    - Public proof generation
    """

    # Test mode flag for development/testing
    _TEST_MODE = False

    @classmethod
    def enable_test_mode(cls):
        """Enable test mode (for development only)"""
        cls._TEST_MODE = True
        logger.warning("DrawVerification test mode ENABLED")

    @classmethod
    def disable_test_mode(cls):
        """Disable test mode"""
        cls._TEST_MODE = False

    @classmethod
    def generate_verification_record(cls, draw_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generate a complete verification record for a draw.

        Args:
            draw_data: Dictionary containing draw information
                Required keys:
                - draw_number: int
                - lottery_id: int or lottery_name: str
                - draw_date: str (ISO format)
                - main_numbers: List[int]
                - extra_numbers: List[int]
                Optional keys:
                - ticket_count: int
                - rng_provider: str
                - timestamp: str

        Returns:
            Dictionary containing:
                - hash: str (SHA-256 hash)
                - draw_data: dict (the input data)
                - timestamp: str (when verification was created)
                - algorithm: str (hash algorithm used)
                - test_mode: bool (whether in test mode)
        """
        cls._validate_draw_data(draw_data)

        # Create verification data
        verification_data = {
            'draw_data': draw_data.copy(),
            'timestamp': datetime.utcnow().isoformat(),
            'algorithm': 'SHA-256',
        }

        # Generate hash
        hash_string = cls._create_hash_string(verification_data)
        verification_hash = cls._compute_hash(hash_string)

        # Add hash to verification data
        verification_data['hash'] = verification_hash
        verification_data['test_mode'] = cls._TEST_MODE

        logger.info(f"Generated verification record for draw {draw_data.get('draw_number')}")

        return verification_data

    @classmethod
    def verify_hash(cls, verification_data: Dict, stored_hash: str) -> bool:
        """
        Verify that a draw's hash matches its data.

        Args:
            verification_data: Dictionary with draw data and metadata
            stored_hash: The hash to verify against

        Returns:
            True if hash is valid, False otherwise
        """
        # Extract hash if present in data (for comparison)
        data_for_hashing = verification_data.copy()
        data_for_hashing.pop('hash', None)

        # Recreate hash string
        hash_string = cls._create_hash_string(data_for_hashing)

        # Compute hash
        computed_hash = cls._compute_hash(hash_string)

        # Compare
        is_valid = hmac.compare_digest(computed_hash, stored_hash)

        if is_valid:
            logger.info("Hash verification successful")
        else:
            logger.error("Hash verification FAILED")

        return is_valid

    @classmethod
    def generate_public_proof(cls, draw_data: Dict, verification_hash: str) -> Dict[str, Any]:
        """
        Generate a publicly verifiable proof of the draw.

        Args:
            draw_data: Draw information
            verification_hash: Hash of the draw

        Returns:
            Dictionary with public proof data
        """
        return {
            'draw_number': draw_data.get('draw_number'),
            'lottery': draw_data.get('lottery_name', draw_data.get('lottery_id')),
            'draw_date': draw_data.get('draw_date'),
            'main_numbers': draw_data.get('main_numbers'),
            'extra_numbers': draw_data.get('extra_numbers'),
            'verification_hash': verification_hash,
            'rng_provider': draw_data.get('rng_provider', 'crypto'),
            'timestamp': draw_data.get('timestamp'),
            'algorithm': 'SHA-256',
            'public_url': f"/api/lottery/draws/verify/{verification_hash}",
        }

    @classmethod
    def _validate_draw_data(cls, draw_data: Dict) -> None:
        """Validate that draw data contains required fields"""
        required_fields = ['draw_number', 'draw_date', 'main_numbers']

        missing = [field for field in required_fields if field not in draw_data]

        if missing:
            raise ValueError(f"Missing required fields: {missing}")

        # Validate data types
        if not isinstance(draw_data['main_numbers'], list):
            raise ValueError("main_numbers must be a list")

        if 'extra_numbers' in draw_data and not isinstance(draw_data['extra_numbers'], list):
            raise ValueError("extra_numbers must be a list")

    @classmethod
    def _create_hash_string(cls, data: Dict) -> str:
        """
        Create a deterministic string from data for hashing.

        Args:
            data: Dictionary to convert

        Returns:
            Deterministic JSON string
        """
        # Sort keys for deterministic ordering
        return json.dumps(data, sort_keys=True, separators=(',', ':'))

    @classmethod
    def _compute_hash(cls, data: str) -> str:
        """
        Compute SHA-256 hash of data.

        Args:
            data: String to hash

        Returns:
            Hexadecimal hash string
        """
        return hashlib.sha256(data.encode()).hexdigest()


class MerkleTree:
    """
    Merkle Tree for verifying multiple draws.

    Useful for creating a compact proof of multiple draws.
    """

    @classmethod
    def build_tree(cls, hashes: list) -> Dict[str, Any]:
        """
        Build a Merkle tree from a list of hashes.

        Args:
            hashes: List of hash strings

        Returns:
            Dictionary with merkle_root and tree structure
        """
        if not hashes:
            raise ValueError("Cannot build tree from empty list")

        # Ensure even number of leaves (duplicate last if odd)
        if len(hashes) % 2 == 1:
            hashes.append(hashes[-1])

        tree = [hashes]

        while len(tree[-1]) > 1:
            level = tree[-1]
            new_level = []

            for i in range(0, len(level), 2):
                # Combine two adjacent nodes
                left = level[i]
                right = level[i + 1] if i + 1 < len(level) else level[i]

                # Hash combination
                combined = left + right
                new_hash = hashlib.sha256(combined.encode()).hexdigest()
                new_level.append(new_hash)

            tree.append(new_level)

        return {
            'merkle_root': tree[-1][0] if tree else '',
            'tree': tree,
            'leaf_count': len(hashes),
        }


def create_draw_signature(draw_data: Dict, private_key: str) -> str:
    """
    Create a digital signature for a draw.

    Args:
        draw_data: Draw information
        private_key: Private key for signing

    Returns:
        Signature string
    """
    # Create hash of draw data
    hash_string = json.dumps(draw_data, sort_keys=True)
    draw_hash = hashlib.sha256(hash_string.encode()).hexdigest()

    # Sign with HMAC
    signature = hmac.new(
        private_key.encode(),
        draw_hash.encode(),
        hashlib.sha256
    ).hexdigest()

    return signature
