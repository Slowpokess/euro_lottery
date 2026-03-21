"""
Cryptographically Secure Random Number Generator for Lottery

This module provides secure RNG implementations for lottery draws.
All number generation uses cryptographically secure methods.
"""
import secrets
import hashlib
import logging
from typing import List, Optional, Dict, Any
from decimal import Decimal
from abc import ABC, abstractmethod

logger = logging.getLogger(__name__)


class BaseRNGProvider(ABC):
    """
    Abstract base class for RNG providers.
    All RNG implementations must inherit from this.
    """

    @abstractmethod
    def generate_numbers(self, count: int, range_max: int) -> List[int]:
        """
        Generate unique random numbers in a range.

        Args:
            count: How many numbers to generate
            range_max: Maximum value (range is 1 to range_max)

        Returns:
            List of unique random numbers sorted in ascending order

        Raises:
            ValueError: If parameters are invalid
        """
        pass

    @abstractmethod
    def generate_weighted(self, weights: List[float]) -> int:
        """
        Generate a random index based on weights.

        Args:
            weights: List of weights (probabilities)

        Returns:
            Index of selected element
        """
        pass

    @abstractmethod
    def get_provider_info(self) -> Dict[str, Any]:
        """
        Get information about the RNG provider.

        Returns:
            Dict with provider details
        """
        pass


class CryptoRNGProvider(BaseRNGProvider):
    """
    Cryptographically secure RNG using Python's secrets module.

    This is the default and recommended provider for lottery draws.
    It uses the operating system's CSPRNG (Cryptographically Secure
    Pseudo-Random Number Generator).
    """

    def __init__(self):
        """Initialize the crypto RNG provider"""
        self.provider_name = "crypto"
        self.provider_version = "1.0"

    def generate_numbers(self, count: int, range_max: int) -> List[int]:
        """
        Generate unique random numbers using secrets module.

        Args:
            count: How many numbers to generate
            range_max: Maximum value (range is 1 to range_max)

        Returns:
            List of unique random numbers sorted in ascending order

        Raises:
            ValueError: If parameters are invalid
        """
        # Validate parameters
        if count <= 0:
            raise ValueError("count must be positive")
        if range_max <= 0:
            raise ValueError("range_max must be positive")
        if count > range_max:
            raise ValueError(
                f"Cannot generate {count} unique numbers from range 1-{range_max}"
            )

        # Generate numbers using secrets.SystemRandom
        # This uses the OS's CSPRNG (Cryptographically Secure Pseudo-Random Number Generator)
        random_generator = secrets.SystemRandom()

        # Sample unique numbers from the range
        # secrets.SystemRandom() doesn't have sample(), so we use random.SystemRandom
        import random
        secure_random = random.SystemRandom()
        numbers = secure_random.sample(range(1, range_max + 1), count)

        # Sort in ascending order (standard for lottery)
        numbers.sort()

        logger.info(f"Generated {count} numbers from range 1-{range_max}: {numbers}")

        return numbers

    def generate_weighted(self, weights: List[float]) -> int:
        """
        Generate a random index based on weights using secure random.

        Args:
            weights: List of weights (probabilities)

        Returns:
            Index of selected element based on weights
        """
        if not weights:
            raise ValueError("weights list cannot be empty")

        import random
        secure_random = random.SystemRandom()

        # Generate random choice based on weights
        population = list(range(len(weights)))
        chosen = secure_random.choices(population, weights=weights, k=1)[0]

        return chosen

    def get_provider_info(self) -> Dict[str, Any]:
        """Get information about this RNG provider"""
        return {
            'name': self.provider_name,
            'version': self.provider_version,
            'description': 'Cryptographically secure RNG using Python secrets module',
            'csrf_safe': True,
            'algorithm': 'OS CSPRNG (Cryptographically Secure Pseudo-Random Number Generator)',
        }


class ExternalRNGProvider(BaseRNGProvider):
    """
    External RNG provider (e.g., random.org API).

    This is an optional provider that can use external services
    for generating random numbers. Includes fallback to internal RNG.
    """

    def __init__(self, api_url: Optional[str] = None, api_key: Optional[str] = None):
        """
        Initialize external RNG provider.

        Args:
            api_url: URL of the external RNG API
            api_key: API key for the service
        """
        self.api_url = api_url
        self.api_key = api_key
        self.provider_name = "external"
        self.provider_version = "1.0"
        self.fallback_provider = CryptoRNGProvider()

    def generate_numbers(self, count: int, range_max: int) -> List[int]:
        """
        Generate random numbers using external API.

        Falls back to crypto RNG if external service fails.

        Args:
            count: How many numbers to generate
            range_max: Maximum value

        Returns:
            List of unique random numbers sorted in ascending order
        """
        if not self.api_url:
            logger.warning("No external API configured, using fallback RNG")
            return self.fallback_provider.generate_numbers(count, range_max)

        try:
            # Try to use external service
            # Example: random.org API (would be implemented here)
            import requests

            response = requests.post(
                self.api_url,
                json={
                    'jsonrpc': '2.0',
                    'method': 'generateIntegers',
                    'params': {
                        'apiKey': self.api_key,
                        'n': count,
                        'min': 1,
                        'max': range_max,
                        'replacement': False,
                    },
                    'id': 1,
                },
                timeout=10,
            )

            if response.status_code == 200:
                data = response.json()
                if 'result' in data and 'random' in data['result']:
                    numbers = data['result']['random']['data']
                    numbers.sort()
                    logger.info(f"Generated numbers using external API: {numbers}")
                    return numbers

        except Exception as e:
            logger.warning(f"External RNG failed: {e}, using fallback")

        # Fallback to crypto RNG
        return self.fallback_provider.generate_numbers(count, range_max)

    def generate_weighted(self, weights: List[float]) -> int:
        """Generate weighted random index (uses fallback)"""
        return self.fallback_provider.generate_weighted(weights)

    def get_provider_info(self) -> Dict[str, Any]:
        """Get information about this RNG provider"""
        return {
            'name': self.provider_name,
            'version': self.provider_version,
            'description': 'External RNG provider with fallback to crypto RNG',
            'api_url': self.api_url if self.api_url else 'Not configured',
            'has_fallback': True,
        }


class DeterministicRNGProvider(BaseRNGProvider):
    """
    Deterministic RNG for testing purposes.

    This generates predictable random numbers based on a seed.
    DO NOT use in production!
    """

    def __init__(self, seed: int = 42):
        """
        Initialize deterministic RNG with a seed.

        Args:
            seed: Seed for random number generation
        """
        self.seed = seed
        self.provider_name = "deterministic_test"

    def generate_numbers(self, count: int, range_max: int) -> List[int]:
        """Generate predictable random numbers for testing"""
        import random

        random.seed(self.seed)
        numbers = random.sample(range(1, range_max + 1), count)
        numbers.sort()

        logger.warning(f"Using TEST RNG with seed={self.seed}: {numbers}")

        return numbers

    def generate_weighted(self, weights: List[float]) -> int:
        """Generate weighted random index for testing"""
        import random

        random.seed(self.seed)
        population = list(range(len(weights)))
        return random.choices(population, weights=weights, k=1)[0]

    def get_provider_info(self) -> Dict[str, Any]:
        """Get info about this test RNG provider"""
        return {
            'name': self.provider_name,
            'description': 'DETERMINISTIC RNG FOR TESTING ONLY - DO NOT USE IN PRODUCTION',
            'seed': self.seed,
        }


# Global registry of RNG providers
_RNG_PROVIDERS: Dict[str, BaseRNGProvider] = {}


def register_provider(name: str, provider: BaseRNGProvider) -> None:
    """
    Register an RNG provider.

    Args:
        name: Provider name/identifier
        provider: Provider instance
    """
    _RNG_PROVIDERS[name] = provider
    logger.info(f"Registered RNG provider: {name}")


def get_rng_provider(provider_type: str = 'crypto') -> BaseRNGProvider:
    """
    Get an RNG provider instance.

    Args:
        provider_type: Type of provider ('crypto', 'external', 'test')

    Returns:
        RNG provider instance
    """
    # Check if provider is already instantiated
    if provider_type in _RNG_PROVIDERS:
        return _RNG_PROVIDERS[provider_type]

    # Create new provider instance
    from django.conf import settings

    if provider_type == 'crypto':
        provider = CryptoRNGProvider()
        register_provider('crypto', provider)
        return provider

    elif provider_type == 'external':
        # Get external RNG config from settings
        api_url = getattr(settings, 'RNG_SETTINGS', {}).get('API_URL')
        api_key = getattr(settings, 'RNG_SETTINGS', {}).get('API_KEY')

        provider = ExternalRNGProvider(api_url=api_url, api_key=api_key)
        register_provider('external', provider)
        return provider

    elif provider_type == 'test':
        # Use deterministic RNG for testing
        test_mode = getattr(settings, 'TESTING', False)
        if not test_mode:
            logger.warning("Using TEST RNG in non-test environment!")

        provider = DeterministicRNGProvider(seed=42)
        register_provider('test', provider)
        return provider

    else:
        logger.warning(f"Unknown provider type: {provider_type}, using crypto")
        return get_rng_provider('crypto')


def verify_randomness(numbers: List[int], expected_count: int, expected_range: int) -> bool:
    """
    Basic verification of generated numbers.

    Args:
        numbers: Generated numbers to verify
        expected_count: Expected count of numbers
        expected_range: Expected range (1 to expected_range)

    Returns:
        True if numbers pass basic checks
    """
    # Check count
    if len(numbers) != expected_count:
        logger.error(f"Expected {expected_count} numbers, got {len(numbers)}")
        return False

    # Check for duplicates
    if len(set(numbers)) != len(numbers):
        logger.error("Duplicate numbers found")
        return False

    # Check range
    if any(n < 1 or n > expected_range for n in numbers):
        logger.error(f"Numbers outside range 1-{expected_range}")
        return False

    return True


def generate_draw_seed(draw_data: Dict) -> str:
    """
    Generate a seed value for audit trail.

    Args:
        draw_data: Data about the draw

    Returns:
        Seed hash
    """
    import json

    # Create deterministic seed from draw data
    seed_data = json.dumps(draw_data, sort_keys=True)
    seed_hash = hashlib.sha256(seed_data.encode()).hexdigest()

    return seed_hash
