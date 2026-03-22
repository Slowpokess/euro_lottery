from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .rbac_models import AdminProfile, Permission, RolePermission, UserRole

User = get_user_model()


class PermissionSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Permission
        fields = ('id', 'resource', 'action', 'name', 'description', 'full_name')


class UserRoleSerializer(serializers.ModelSerializer):
    permissions = serializers.SerializerMethodField()
    permission_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = UserRole
        fields = (
            'id',
            'role_type',
            'name',
            'description',
            'is_system_role',
            'is_active',
            'permissions',
            'permission_ids',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'is_system_role', 'created_at', 'updated_at')

    def get_permissions(self, obj):
        permissions = Permission.objects.filter(role_permissions__role=obj).order_by('resource', 'action')
        return PermissionSerializer(permissions, many=True).data

    def create(self, validated_data):
        permission_ids = validated_data.pop('permission_ids', [])
        role = UserRole.objects.create(**validated_data)
        self._sync_permissions(role, permission_ids)
        return role

    def _sync_permissions(self, role, permission_ids):
        granted_by = self.context['request'].user
        permissions = Permission.objects.filter(id__in=permission_ids)
        for permission in permissions:
            RolePermission.objects.get_or_create(
                role=role,
                permission=permission,
                defaults={'granted_by': granted_by},
            )


class RolePermissionUpdateSerializer(serializers.Serializer):
    permission_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=True,
    )
    notes = serializers.CharField(required=False, allow_blank=True)


class AdminProfileListSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    is_active = serializers.BooleanField(source='user.is_active', read_only=True)
    is_staff = serializers.BooleanField(source='user.is_staff', read_only=True)
    is_superuser = serializers.BooleanField(source='user.is_superuser', read_only=True)
    role_name = serializers.CharField(source='role.name', read_only=True)
    role_type = serializers.CharField(source='role.role_type', read_only=True)
    assigned_by_email = serializers.EmailField(source='assigned_by.email', read_only=True)

    class Meta:
        model = AdminProfile
        fields = (
            'id',
            'user_id',
            'email',
            'username',
            'first_name',
            'last_name',
            'is_active',
            'is_staff',
            'is_superuser',
            'role',
            'role_name',
            'role_type',
            'status',
            'employee_id',
            'department',
            'position',
            'hire_date',
            'assigned_by',
            'assigned_by_email',
            'assigned_at',
            'require_2fa',
            'two_factor_enabled',
            'allowed_ips',
            'last_login_ip',
            'last_login_at',
            'notes',
            'created_at',
            'updated_at',
        )


class AdminProfileCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone_number = serializers.CharField(max_length=20, required=False, allow_blank=True)
    role_id = serializers.PrimaryKeyRelatedField(
        queryset=UserRole.objects.filter(role_type__in=['super_admin', 'admin']),
        source='role',
    )
    status = serializers.ChoiceField(choices=AdminProfile.STATUS_CHOICES, required=False, default='active')
    employee_id = serializers.CharField(max_length=50, required=False, allow_blank=True, allow_null=True)
    department = serializers.CharField(max_length=100, required=False, allow_blank=True)
    position = serializers.CharField(max_length=100, required=False, allow_blank=True)
    hire_date = serializers.DateField(required=False, allow_null=True)
    require_2fa = serializers.BooleanField(required=False, default=True)
    allowed_ips = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('User with this email already exists.')
        return value

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('User with this username already exists.')
        return value

    @transaction.atomic
    def create(self, validated_data):
        role = validated_data.pop('role')
        password = validated_data.pop('password')
        phone_number = validated_data.pop('phone_number', '')
        request_user = self.context['request'].user

        user = User.objects.create_user(
            email=validated_data.pop('email'),
            username=validated_data.pop('username'),
            password=password,
            first_name=validated_data.pop('first_name', ''),
            last_name=validated_data.pop('last_name', ''),
            phone_number=phone_number or None,
            is_verified=True,
            is_staff=True,
            is_superuser=role.role_type == 'super_admin',
        )

        return AdminProfile.objects.create(
            user=user,
            role=role,
            assigned_by=request_user,
            assigned_at=timezone.now(),
            **validated_data,
        )


class AdminProfileUpdateSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', required=False)
    username = serializers.CharField(source='user.username', required=False)
    first_name = serializers.CharField(source='user.first_name', required=False, allow_blank=True)
    last_name = serializers.CharField(source='user.last_name', required=False, allow_blank=True)
    phone_number = serializers.CharField(source='user.phone_number', required=False, allow_blank=True)
    is_active = serializers.BooleanField(source='user.is_active', required=False)
    role_id = serializers.PrimaryKeyRelatedField(
        queryset=UserRole.objects.filter(role_type__in=['super_admin', 'admin']),
        source='role',
        required=False,
    )

    class Meta:
        model = AdminProfile
        fields = (
            'email',
            'username',
            'first_name',
            'last_name',
            'phone_number',
            'is_active',
            'role_id',
            'status',
            'employee_id',
            'department',
            'position',
            'hire_date',
            'require_2fa',
            'two_factor_enabled',
            'allowed_ips',
            'notes',
        )

    def validate(self, attrs):
        user_data = attrs.get('user', {})
        user = self.instance.user

        email = user_data.get('email')
        if email and User.objects.exclude(pk=user.pk).filter(email=email).exists():
            raise serializers.ValidationError({'email': 'User with this email already exists.'})

        username = user_data.get('username')
        if username and User.objects.exclude(pk=user.pk).filter(username=username).exists():
            raise serializers.ValidationError({'username': 'User with this username already exists.'})

        return attrs

    @transaction.atomic
    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        role = validated_data.pop('role', None)

        for attr, value in user_data.items():
            setattr(instance.user, attr, value)

        if role is not None:
            instance.role = role
            instance.user.is_superuser = role.role_type == 'super_admin'
            instance.user.is_staff = True

        instance.user.save()

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


class ManagedUserSerializer(serializers.ModelSerializer):
    role_type = serializers.SerializerMethodField()
    admin_status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'username',
            'first_name',
            'last_name',
            'is_active',
            'is_staff',
            'is_superuser',
            'is_verified',
            'kyc_status',
            'phone_number',
            'date_joined',
            'role_type',
            'admin_status',
        )

    def get_role_type(self, obj):
        if hasattr(obj, 'admin_profile'):
            return obj.admin_profile.role.role_type
        if hasattr(obj, 'support_profile'):
            return 'support'
        return 'player'

    def get_admin_status(self, obj):
        if hasattr(obj, 'admin_profile'):
            return obj.admin_profile.status
        return None


class ManagedUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'first_name',
            'last_name',
            'phone_number',
            'is_active',
            'is_verified',
            'kyc_status',
            'daily_limit',
            'weekly_limit',
            'monthly_limit',
        )
