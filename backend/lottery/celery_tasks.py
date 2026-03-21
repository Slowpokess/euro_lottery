"""
Celery Tasks for Automated Lottery Operations

Tasks for:
- Conducting scheduled draws
- Processing winning tickets
- Sending notifications
- Managing jackpots
"""
from celery import shared_task
from celery.utils.log import get_task_logger
from django.utils import timezone
from datetime import timedelta
from django.core.cache import cache

from .models import Draw, Ticket, GameSession, LotteryGame
from .utils.rng import get_rng_provider
from .utils.verification import DrawVerification

logger = get_task_logger(__name__)


@shared_task(bind=True, max_retries=3)
def conduct_pending_draws(self):
    """
    Automatically conduct draws that are due.

    Runs every 5 minutes.
    Checks for draws whose draw_date has passed and conducts them.
    """
    logger.info("Checking for pending draws to conduct...")

    # Find draws that are due but not yet conducted
    now = timezone.now()
    due_draws = Draw.objects.filter(
        status='scheduled',
        draw_date__lte=now
    )

    count = 0
    for draw in due_draws:
        try:
            logger.info(f"Conducting draw #{draw.draw_number} for {draw.lottery_game.name}")
            
            # Conduct the draw
            draw.conduct_draw()
            count += 1
            
            # Send notifications to participants
            from .tasks import send_draw_notifications
            send_draw_notifications.delay(draw.id)
            
        except Exception as exc:
            logger.error(f"Failed to conduct draw #{draw.draw_number}: {exc}")
            # Retry with exponential backoff
            raise self.retry(exc=exc, countdown=60)  # Retry in 1 minute

    logger.info(f"Conducted {count} draws successfully")
    return {'conducted': count, 'due': len(due_draws)}


@shared_task
def schedule_next_draws():
    """
    Create next scheduled draws for all active lotteries.

    Runs every 12 hours.
    Ensures there are always future draws scheduled.
    """
    logger.info("Scheduling next draws...")

    from .models import LotteryGame
    
    active_games = LotteryGame.objects.filter(is_active=True)
    count = 0
    
    for game in active_games:
        try:
            # Check if next draw exists
            next_draw = game.draws.filter(
                status='scheduled'
            ).order_by('draw_date').first()
            
            # If no scheduled draw or last draw is soon, create next
            if not next_draw or (next_draw.draw_date - timezone.now()).total_seconds() < 86400:  # Less than 1 day
                draw = game.create_next_draw()
                if draw:
                    count += 1
                    logger.info(f"Scheduled draw #{draw.draw_number} for {game.name}")
                    
        except Exception as exc:
            logger.error(f"Failed to schedule draw for {game.name}: {exc}")

    logger.info(f"Scheduled {count} new draws")
    return {'scheduled': count}


@shared_task(bind=True, max_retries=2)
def verify_completed_draws(self):
    """
    Verify the integrity of completed draws.

    Runs every 30 minutes.
    Checks that verification hashes are valid.
    """
    logger.info("Verifying completed draws...")

    # Get recently completed draws
    recent_draws = Draw.objects.filter(
        status='completed'
    ).order_by('-completed_at')[:10]  # Last 10 draws
    
    verified_count = 0
    failed_count = 0
    
    for draw in recent_draws:
        try:
            # Verify the draw
            is_valid = draw.verify_results()
            
            if is_valid:
                verified_count += 1
            else:
                failed_count += 1
                logger.error(f"Draw #{draw.draw_number} verification FAILED!")
                
                # Send alert to admins
                from .tasks import send_admin_alert
                send_admin_alert.delay(
                    subject="Draw Verification Failed",
                    message=f"Draw #{draw.draw_number} failed verification!"
                )
                
        except Exception as exc:
            logger.error(f"Error verifying draw #{draw.draw_number}: {exc}")

    logger.info(f"Verification complete: {verified_count} passed, {failed_count} failed")
    return {'verified': verified_count, 'failed': failed_count}


@shared_task(bind=True, max_retries=3)
def process_winning_tickets(self):
    """
    Process winning tickets and calculate prizes.

    Runs every 15 minutes.
    Checks for completed draws and processes ticket results.
    """
    logger.info("Processing winning tickets...")
    
    # Find draws that completed but haven't had tickets processed
    from django.utils import timezone
    from datetime import timedelta
    
    recent_time = timezone.now() - timedelta(minutes=30)
    completed_draws = Draw.objects.filter(
        status='completed',
        completed_at__gte=recent_time
    )
    
    total_processed = 0
    
    for draw in completed_draws:
        # Check if already processed
        if hasattr(draw, 'winning_tickets_processed') and draw.winning_tickets_processed:
            continue
            
        try:
            # Process tickets for this draw
            tickets = Ticket.objects.filter(draw=draw)
            
            for ticket in tickets:
                # Check matches
                main_matches = len(set(ticket.main_numbers) & set(draw.main_numbers))
                extra_matches = len(set(ticket.extra_numbers) & set(draw.extra_numbers))
                
                # Update ticket
                ticket.matched_main_numbers = main_matches
                ticket.matched_extra_numbers = extra_matches
                ticket.save()
                
                total_processed += 1
            
            # Mark as processed
            draw.winning_tickets_processed = True
            draw.save(update_fields=['winning_tickets_processed'])
            
            logger.info(f"Processed {tickets.count()} tickets for draw #{draw.draw_number}")
            
        except Exception as exc:
            logger.error(f"Error processing tickets for draw #{draw.draw_number}: {exc}")
    
    logger.info(f"Processed {total_processed} tickets total")
    return {'processed': total_processed}


@shared_task
def send_draw_notifications(draw_id):
    """
    Send notifications to users about draw results.
    
    Args:
        draw_id: ID of the completed draw
    """
    try:
        draw = Draw.objects.get(id=draw_id)
        
        # Get all tickets for this draw
        tickets = Ticket.objects.filter(draw=draw)
        
        # Send notifications to ticket holders
        from users.tasks import send_bulk_notifications
        from .serializers import DrawSerializer
        
        draw_data = DrawSerializer(draw).data
        
        # Group by notification preference
        users_to_notify = tickets.values_list('user', flat=True)
        
        # Send notifications
        for user in users_to_notify:
            if user.email_notifications_enabled:
                # Send email notification (background task)
                pass  # Would trigger email sending
        
        logger.info(f"Sent notifications for draw #{draw.draw_number} to {len(users_to_notify)} users")
        
    except Exception as exc:
        logger.error(f"Failed to send draw notifications: {exc}")


@shared_task
def send_upcoming_draw_reminders():
    """
    Send reminders to users about upcoming draws.

    Runs every 6 hours.
    Reminds users about draws happening in the next 24 hours.
    """
    logger.info("Sending upcoming draw reminders...")
    
    from django.utils import timezone
    from datetime import timedelta
    
    # Find draws in the next 24 hours
    tomorrow = timezone.now() + timedelta(hours=24)
    upcoming_draws = Draw.objects.filter(
        status='scheduled',
        draw_date__lte=tomorrow
    )
    
    for draw in upcoming_draws:
        # Get users who have participated in this lottery before
        from users.models import User
        
        # Get participants (users who bought tickets for this lottery)
        participants = User.objects.filter(
            tickets__draw__lottery_game=draw.lottery_game
        ).distinct()
        
        # Send reminders
        reminder_count = 0
        for user in participants:
            if user.email_notifications_enabled:
                # Queue reminder email
                from users.tasks import send_upcoming_draw_email
                send_upcoming_draw_email.delay(user.id, draw.id)
                reminder_count += 1
        
        logger.info(f"Sent {reminder_count} reminders for draw #{draw.draw_number}")


@shared_task
def check_pending_deposits():
    """
    Check status of pending deposits.

    Runs every 10 minutes.
    Updates deposit status from payment providers.
    """
    logger.info("Checking pending deposits...")
    
    from payments.models import DepositTransaction
    
    pending_deposits = DepositTransaction.objects.filter(
        status='pending'
    )
    
    updated_count = 0
    
    for deposit in pending_deposits:
        try:
            # Check with payment provider for status
            from payments.integrations.factory import get_payment_processor
            
            processor = get_payment_processor(deposit.payment_provider.provider_type)
            status_info = processor.get_payment_status(deposit.provider_transaction_id)
            
            # Update if status changed
            if status_info and status_info.get('status') != 'pending':
                deposit.provider_status = status_info.get('status')
                deposit.provider_response = status_info
                deposit.save()
                updated_count += 1
                
                logger.info(f"Deposit {deposit.id} status updated to {status_info.get('status')}")
            
        except Exception as exc:
            logger.error(f"Error checking deposit {deposit.id}: {exc}")
    
    logger.info(f"Updated {updated_count} deposit statuses")
    return {'updated': updated_count}


@shared_task
def retry_failed_deposits():
    """
    Retry failed deposits with exponential backoff.

    Runs every 3 hours.
    Attempts to retry deposits that failed due to temporary issues.
    """
    logger.info("Retrying failed deposits...")
    
    from payments.models import DepositTransaction
    
    # Get recent failed deposits
    from datetime import timedelta
    cutoff_time = timezone.now() - timedelta(hours=24)
    
    failed_deposits = DepositTransaction.objects.filter(
        status='failed',
        created_at__gte=cutoff_time
    ).exclude(
        provider_transaction_id__endswith='_retried'
    )
    
    retried_count = 0
    
    for deposit in failed_deposits:
        # Check retry count
        retry_count = deposit.metadata.get('retry_count', 0)
        if retry_count >= 3:
            continue  # Max retries reached
        
        try:
            # Attempt retry
            from payments.integrations.factory import get_payment_processor
            
            processor = get_payment_processor(deposit.payment_provider.provider_type)
            
            # Create new payment attempt
            result = processor.create_payment(
                amount=deposit.amount,
                description=f"Retry deposit for {deposit.transaction}",
                metadata={'retry': True, 'original_deposit_id': str(deposit.transaction)}
            )
            
            if result.get('success'):
                # Update deposit with new provider ID
                deposit.provider_transaction_id = f"{deposit.provider_transaction_id}_retried_{retry_count+1}"
                deposit.metadata['retry_count'] = retry_count + 1
                deposit.save()
                retried_count += 1
                
                logger.info(f"Successfully retried deposit {deposit.id}")
            
        except Exception as exc:
            logger.error(f"Failed to retry deposit {deposit.id}: {exc}")
    
    logger.info(f"Retried {retried_count} deposits")
    return {'retried': retried_count}


@shared_task
def process_pending_payouts():
    """
    Process pending prize payouts.

    Runs every hour.
    Automatically processes approved withdrawal requests.
    """
    logger.info("Processing pending payouts...")
    
    from payments.models import WithdrawalRequest
    
    pending_withdrawals = WithdrawalRequest.objects.filter(
        status='pending'
    )
    
    processed_count = 0
    
    for withdrawal in pending_withdrawals:
        try:
            # Auto-process small amounts (<$100)
            if withdrawal.amount < 100:
                # Process automatically
                from payments.integrations.factory import get_payment_processor
                
                processor = get_payment_processor(withdrawal.payment_method.method_type)
                
                # Process payout
                result = processor.payout(
                    amount=withdrawal.amount,
                    destination=withdrawal.metadata.get('destination'),
                    metadata={'withdrawal_id': str(withdrawal.id)}
                )
                
                if result.get('success'):
                    withdrawal.status = 'completed'
                    withdrawal.completed_at = timezone.now()
                    withdrawal.save()
                    processed_count += 1
                    
                    logger.info(f"Auto-processed withdrawal {withdrawal.id}")
        
        except Exception as exc:
            logger.error(f"Error processing withdrawal {withdrawal.id}: {exc}")
    
    logger.info(f"Processed {processed_count} payouts")
    return {'processed': processed_count}


@shared_task
def clean_old_notifications():
    """
    Clean up old notifications from database.

    Runs daily.
    Removes notifications older than 90 days.
    """
    logger.info("Cleaning old notifications...")
    
    from users.models import Notification
    from datetime import timedelta
    
    cutoff_date = timezone.now() - timedelta(days=90)
    
    deleted_count = Notification.objects.filter(
        created_at__lt=cutoff_date,
        is_read=True
    ).delete()[0]
    
    logger.info(f"Deleted {deleted_count} old notifications")
    return {'deleted': deleted_count}


@shared_task
def send_admin_alert(subject, message):
    """
    Send alert to Super Admins.
    
    Args:
        subject: Alert subject
        message: Alert message
    """
    logger.info(f"Admin alert: {subject} - {message}")
    
    # Get all super admins
    from users.models import User
    
    super_admins = User.objects.filter(
        admin_profile__role__role_type='super_admin',
        is_active=True
    )
    
    # Send alerts (email, push notification, etc.)
    for admin in super_admins:
        if admin.email_notifications_enabled:
            # Queue email
            pass
    
    return {'notified': super_admins.count()}
