"""
Comprehensive tests for Random Number Generator

Tests cover:
- Statistical randomness (chi-square test)
- Uniformity of distribution
- Independence of draws
- Edge cases and error handling
- Performance under load
"""
import pytest
from decimal import Decimal
from lottery.utils.rng import (
    CryptoRNGProvider,
    ExternalRNGProvider,
    DeterministicRNGProvider,
    get_rng_provider,
    verify_randomness,
    generate_draw_seed,
)
import statistics
from scipy import stats


class TestCryptoRNGProvider:
    """Test the cryptographic RNG provider"""

    def test_generate_basic_numbers(self):
        """Test basic number generation"""
        provider = CryptoRNGProvider()
        numbers = provider.generate_numbers(count=5, range_max=50)

        assert len(numbers) == 5
        assert all(1 <= n <= 50 for n in numbers)
        assert len(set(numbers)) == 5  # All unique
        assert numbers == sorted(numbers)  # Sorted ascending

    def test_generate_full_range(self):
        """Test generating numbers from full range"""
        provider = CryptoRNGProvider()
        numbers = provider.generate_numbers(count=10, range_max=10)

        assert len(numbers) == 10
        assert sorted(numbers) == list(range(1, 11))

    def test_invalid_parameters(self):
        """Test error handling for invalid parameters"""
        provider = CryptoRNGProvider()

        with pytest.raises(ValueError):
            provider.generate_numbers(count=0, range_max=50)

        with pytest.raises(ValueError):
            provider.generate_numbers(count=5, range_max=0)

        with pytest.raises(ValueError):
            provider.generate_numbers(count=10, range_max=5)

    def test_weighted_generation(self):
        """Test weighted random generation"""
        provider = CryptoRNGProvider()

        # Test with weights favoring first element
        weights = [0.9, 0.05, 0.05]
        results = [provider.generate_weighted(weights) for _ in range(100)]

        # First element should be chosen most often
        assert results.count(0) > 50  # Should be >90% statistically

    def test_provider_info(self):
        """Test provider information"""
        provider = CryptoRNGProvider()
        info = provider.get_provider_info()

        assert info['name'] == 'crypto'
        assert 'csrf_safe' in info
        assert info['csrf_safe'] is True


class TestRNGStatisticalTests:
    """Statistical tests for randomness"""

    def test_chi_square_test(self):
        """
        Chi-square test for uniformity.
        Tests if numbers are uniformly distributed.
        """
        provider = CryptoRNGProvider()

        # Generate many samples
        num_samples = 1000
        range_max = 10
        samples = []

        for _ in range(num_samples):
            numbers = provider.generate_numbers(count=1, range_max=range_max)
            samples.extend(numbers)

        # Count occurrences
        observed = [samples.count(i) for i in range(1, range_max + 1)]
        expected = [num_samples / range_max] * range_max

        # Chi-square test
        chi2_stat, p_value = stats.chisquare(observed, expected)

        # p-value should be > 0.05 (fail to reject null hypothesis of uniformity)
        assert p_value > 0.05, f"Chi-square test failed: p={p_value}"

    def test_uniform_distribution(self):
        """Test that distribution is uniform using mean test"""
        provider = CryptoRNGProvider()

        num_samples = 1000
        range_max = 100
        samples = []

        for _ in range(num_samples):
            numbers = provider.generate_numbers(count=1, range_max=range_max)
            samples.extend(numbers)

        # Mean should be close to expected mean (range_max + 1) / 2
        sample_mean = statistics.mean(samples)
        expected_mean = (range_max + 1) / 2

        # Allow 5% deviation
        assert abs(sample_mean - expected_mean) / expected_mean < 0.05

    def test_independence_test(self):
        """
        Test for autocorrelation (independence of draws).
        Numbers should not be correlated with previous draws.
        """
        provider = CryptoRNGProvider()

        num_samples = 500
        samples = []

        for _ in range(num_samples):
            numbers = provider.generate_numbers(count=1, range_max=100)
            samples.append(numbers[0])

        # Calculate autocorrelation with lag 1
        # Should be close to 0 for independent draws
        series = samples
        lag1 = series[:-1]
        lag2 = series[1:]

        correlation = statistics.correlation(lag1, lag2)

        # Correlation should be small (< 0.1 absolute value)
        assert abs(correlation) < 0.1


class TestExternalRNGProvider:
    """Test external RNG provider"""

    def test_fallback_on_no_api(self):
        """Test that provider falls back to crypto RNG when no API configured"""
        provider = ExternalRNGProvider(api_url=None, api_key=None)
        numbers = provider.generate_numbers(count=5, range_max=50)

        # Should still generate numbers using fallback
        assert len(numbers) == 5
        assert all(1 <= n <= 50 for n in numbers)

    def test_fallback_on_api_failure(self, requests_mock):
        """Test fallback when external API fails"""
        provider = ExternalRNGProvider(
            api_url='https://api.example.com/rng',
            api_key='test_key'
        )

        # Mock failed API call
        requests_mock.post(
            'https://api.example.com/rng',
            status_code=500
        )

        numbers = provider.generate_numbers(count=5, range_max=50)

        # Should fall back to crypto RNG
        assert len(numbers) == 5


class TestDeterministicRNGProvider:
    """Test deterministic RNG for testing"""

    def test_predictable_output(self):
        """Test that output is predictable with same seed"""
        provider1 = DeterministicRNGProvider(seed=42)
        provider2 = DeterministicRNGProvider(seed=42)

        numbers1 = provider1.generate_numbers(count=5, range_max=50)
        numbers2 = provider2.generate_numbers(count=5, range_max=50)

        assert numbers1 == numbers2

    def test_different_seeds_different_output(self):
        """Test that different seeds produce different output"""
        provider1 = DeterministicRNGProvider(seed=42)
        provider2 = DeterministicRNGProvider(seed=43)

        numbers1 = provider1.generate_numbers(count=5, range_max=50)
        numbers2 = provider2.generate_numbers(count=5, range_max=50)

        assert numbers1 != numbers2


class TestRNGVerification:
    """Test RNG verification utilities"""

    def test_verify_randomness_valid(self):
        """Test verification of valid random numbers"""
        numbers = [1, 5, 10, 15, 20]
        assert verify_randomness(numbers, expected_count=5, expected_range=50) is True

    def test_verify_randomness_invalid_count(self):
        """Test verification detects wrong count"""
        numbers = [1, 5, 10, 15]  # Only 4 numbers
        assert verify_randomness(numbers, expected_count=5, expected_range=50) is False

    def test_verify_randomness_duplicates(self):
        """Test verification detects duplicates"""
        numbers = [1, 5, 10, 10, 20]  # Duplicate 10
        assert verify_randomness(numbers, expected_count=5, expected_range=50) is False

    def test_verify_randomness_out_of_range(self):
        """Test verification detects out of range numbers"""
        numbers = [1, 5, 10, 15, 100]  # 100 is out of range (1-50)
        assert verify_randomness(numbers, expected_count=5, expected_range=50) is False

    def test_generate_draw_seed(self):
        """Test draw seed generation"""
        draw_data = {
            'lottery_id': 1,
            'draw_number': 100,
            'timestamp': '2025-03-21T12:00:00Z',
        }

        seed1 = generate_draw_seed(draw_data)
        seed2 = generate_draw_seed(draw_data)

        # Same data should produce same seed
        assert seed1 == seed2

        # Different data should produce different seed
        different_data = draw_data.copy()
        different_data['draw_number'] = 101
        seed3 = generate_draw_seed(different_data)

        assert seed1 != seed3


class TestRNGPerformance:
    """Performance tests for RNG"""

    def test_generation_speed(self):
        """Test that number generation is fast enough"""
        import time

        provider = CryptoRNGProvider()
        iterations = 1000

        start_time = time.time()

        for _ in range(iterations):
            provider.generate_numbers(count=5, range_max=50)

        elapsed = time.time() - start_time

        # Should complete 1000 generations in less than 1 second
        assert elapsed < 1.0

    def test_concurrent_generation(self):
        """Test thread-safe concurrent generation"""
        import threading

        provider = CryptoRNGProvider()
        results = []
        errors = []

        def generate_numbers():
            try:
                numbers = provider.generate_numbers(count=5, range_max=50)
                results.append(numbers)
            except Exception as e:
                errors.append(e)

        threads = [threading.Thread(target=generate_numbers) for _ in range(10)]

        for t in threads:
            t.start()

        for t in threads:
            t.join()

        # All threads should complete successfully
        assert len(errors) == 0
        assert len(results) == 10

        # Each result should be valid
        for numbers in results:
            assert verify_randomness(numbers, expected_count=5, expected_range=50)


@pytest.fixture
def rng_provider():
    """Fixture providing default RNG provider"""
    return get_rng_provider('crypto')


class TestRNGProviderRegistry:
    """Test RNG provider registry"""

    def test_get_default_provider(self):
        """Test getting default crypto provider"""
        provider = get_rng_provider()
        assert isinstance(provider, CryptoRNGProvider)

    def test_get_crypto_provider(self):
        """Test getting crypto provider explicitly"""
        provider = get_rng_provider('crypto')
        assert isinstance(provider, CryptoRNGProvider)

    def test_get_test_provider(self, settings):
        """Test getting test provider"""
        settings.TESTING = True
        provider = get_rng_provider('test')
        assert isinstance(provider, DeterministicRNGProvider)

    def test_unknown_provider_fallback(self):
        """Test that unknown provider types fall back to crypto"""
        provider = get_rng_provider('unknown_type')
        assert isinstance(provider, CryptoRNGProvider)
