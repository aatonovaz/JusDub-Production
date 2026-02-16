
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel
import razorpay
import hashlib
import hmac
import logging
from app.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)

# Initialize Razorpay Client
# We'll need to add these keys to settings/config.py later
client = razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))

class OrderRequest(BaseModel):
    amount: int  # Amount in smallest currency unit (paise)
    currency: str = "INR"

@router.post("/create-order")
async def create_order(request: OrderRequest):
    try:
        data = {
            "amount": request.amount,
            "currency": request.currency,
            "payment_capture": 1 # Auto capture
        }
        order = client.order.create(data=data)
        return order
    except Exception as e:
        logger.error(f"Error creating Razorpay order: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/verify-payment")
async def verify_payment(request: Request):
    try:
        # Verification logic will go here
        # We need to verify signature
        pass
    except Exception as e:
        logger.error(f"Error verifying payment: {e}")
        raise HTTPException(status_code=500, detail=str(e))
