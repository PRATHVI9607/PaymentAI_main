import Groq from 'groq-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { products, getUserByToken, addTransaction, addLog, getAllUsers } from '@/lib/db';
import { processPaymentGateway } from '@/lib/gateway';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: NextRequest) {
  try {
    const { message, sessionToken, confirmTransfer, pendingTransfer, confirmPurchase, pendingPurchase } = await req.json();

    addLog('info', 'agent', 'AI agent request received', { message, confirmTransfer, confirmPurchase });

    // Validate session token
    if (!sessionToken) {
      addLog('error', 'agent', 'No session token provided');
      return NextResponse.json(
        { error: 'Authentication required. Please login again.' },
        { status: 401 }
      );
    }

    const user = getUserByToken(sessionToken);
    if (!user) {
      addLog('error', 'agent', 'Invalid or expired session token');
      return NextResponse.json(
        { error: 'Your session has expired. Please logout and login again.' },
        { status: 401 }
      );
    }

    // Handle transfer confirmation
    if (confirmTransfer && pendingTransfer) {
      const allUsers = getAllUsers().filter(u => u.id !== user.id);
      const recipient = allUsers.find(u => u.username.toLowerCase() === pendingTransfer.recipient.toLowerCase());
      
      if (recipient && user.balance >= pendingTransfer.amount) {
        const gatewayResult = await processPaymentGateway(user.id, recipient.id, pendingTransfer.amount, sessionToken);
        
        const transferResult = {
          success: gatewayResult.success,
          recipient: recipient.username,
          amount: pendingTransfer.amount,
          logs: gatewayResult.logs,
          message: gatewayResult.message,
        };

        addLog('success', 'agent', `Transfer confirmed: $${pendingTransfer.amount} to ${recipient.username}`, transferResult);
        
        return NextResponse.json({
          response: `✓ Transfer completed! Sent $${pendingTransfer.amount} to ${recipient.username}.`,
          transfer: transferResult,
        });
      } else {
        return NextResponse.json({
          response: 'Transfer failed. Insufficient balance or recipient not found.',
          transfer: { success: false },
        });
      }
    }

    // Handle purchase confirmation
    if (confirmPurchase && pendingPurchase) {
      const product = products.find(p => p.id === pendingPurchase.productId);
      
      if (product && user.balance >= product.price) {
        const newBalance = user.balance - product.price;
        await import('@/lib/db').then(m => m.updateUserBalance(user.id, newBalance));
        
        addTransaction({
          userId: user.id,
          type: 'purchase',
          amount: -product.price,
          description: `Purchased ${product.name}`,
          timestamp: Date.now(),
          status: 'completed',
        });

        const purchaseResult = {
          success: true,
          product: product.name,
          price: product.price,
          newBalance,
        };

        addLog('success', 'agent', `Purchase confirmed: ${product.name}`, purchaseResult);
        
        return NextResponse.json({
          response: `✅ Purchase completed! You bought ${product.name} for $${product.price}. Your new balance is $${newBalance}.`,
          purchase: purchaseResult,
        });
      } else if (!product) {
        return NextResponse.json({
          response: 'Purchase failed. Product not found.',
          purchase: { success: false },
        });
      } else {
        return NextResponse.json({
          response: `Purchase failed. Insufficient balance. You need $${product.price} but only have $${user.balance}.`,
          purchase: { success: false },
        });
      }
    }

    // If user sent "yes" or "no" but there's no pending action, explain
    if (/^(yes|no)$/i.test(message.trim()) && !pendingTransfer && !pendingPurchase) {
      return NextResponse.json({
        response: "It seems like you've responded with a simple 'yes' or 'no', but I'm not sure what you're confirming. Could you please provide more context or clarify what you would like to do? Are you looking to buy a product, transfer money, or something else? I'm here to help with any questions or requests you may have.",
      });
    }

    if (!message) {
      return NextResponse.json(
        { error: 'Message required' },
        { status: 400 }
      );
    }

    const lowerMsg = message.toLowerCase();

    // Check for price preference keywords
    const preferCheap = /\b(cheap|cheapest|affordable|budget|inexpensive|low.?price)\b/i.test(message);
    const preferExpensive = /\b(costly|costliest|expensive|premium|high.?end|luxury|best)\b/i.test(message);

    // Extract category hints
    let categoryHint = '';
    if (/\b(phone|iphone|samsung|mobile)\b/i.test(message)) categoryHint = 'phone';
    else if (/\b(laptop|macbook|dell|hp|lenovo|computer)\b/i.test(message)) categoryHint = 'laptop';
    else if (/\b(headphone|airpod|watch|accessory)\b/i.test(message)) categoryHint = 'accessory';

    // Build context for AI
    let relevantProducts = [...products];
    if (categoryHint) {
      relevantProducts = relevantProducts.filter(p => p.category === categoryHint);
    }

    // Sort by price preference
    if (preferCheap) {
      relevantProducts.sort((a, b) => a.price - b.price);
    } else if (preferExpensive) {
      relevantProducts.sort((a, b) => b.price - a.price);
    } else {
      // Sort by rating for "best" products
      relevantProducts.sort((a, b) => b.rating - a.rating);
    }

    const productContext = relevantProducts
      .slice(0, 5)
      .map(p => `ID: ${p.id}, Name: ${p.name}, Price: $${p.price}, Category: ${p.category}, Description: ${p.description}, Rating: ${p.rating}/5`)
      .join('\n');

    // Get all users for transfer context
    const allUsers = getAllUsers().filter(u => u.id !== user.id);
    const usersContext = allUsers
      .map(u => `${u.username} (${u.fullName})`)
      .join(', ');

    const systemPrompt = `You are a helpful AI shopping assistant for PaymentAI. Current user: ${user.username} (${user.fullName}), Balance: $${user.balance}.

Available products:
${productContext}

Available users for transfers: ${usersContext}

CRITICAL INSTRUCTIONS:

When user wants to BUY/PURCHASE a product:
1. User says things like: "buy the asus", "purchase macbook", "buy it", "lets buy the asus one", "get me the laptop"
2. YOU MUST respond with EXACTLY this format:
   {"action": "purchase", "productId": "PRODUCT_ID_HERE"}
3. Use the exact product ID from the list above
4. Example: {"action": "purchase", "productId": "7"}

When user wants to TRANSFER money:
1. User says: "send X to user", "transfer money"
2. YOU MUST respond with: {"action": "transfer", "recipient": "username", "amount": 100}

When user asks for SUGGESTIONS:
- Just list products with details
- NO JSON needed

EXAMPLES:

User: "show me laptops"
You: "Here are the available laptops: 1. MacBook Pro 14\" ($1999) - M3 chip [4.9/5] 2. ASUS ROG Zephyrus ($2499) - Gaming laptop [4.8/5] 3. Lenovo ThinkPad X1 ($1799) - Business laptop [4.7/5]"

User: "buy the asus laptop" or "lets buy the asus one" or "buy it"
You: {"action": "purchase", "productId": "7"}

User: "get me the macbook"
You: {"action": "purchase", "productId": "3"}

User: "send 50 to bob"
You: {"action": "transfer", "recipient": "bob", "amount": 50}

REMEMBER: When user wants to buy, ONLY output the JSON action. Nothing else!`;

    const completion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message },
      ],
      model: 'llama-3.3-70b-versatile',
      temperature: 0.7,
      max_tokens: 800,
    });

    const aiResponse = completion.choices[0]?.message?.content || 'Sorry, I could not process that.';
    addLog('info', 'agent', 'AI response generated', { response: aiResponse.substring(0, 100) });

    // Check if AI wants to make a purchase or transfer
    let purchaseResult = null;
    let transferResult = null;
    let cleanResponse = aiResponse;

    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*?"action"\s*:\s*"(purchase|transfer)"[\s\S]*?\}/);
      if (jsonMatch) {
        const actionData = JSON.parse(jsonMatch[0]);
        // Remove JSON from the displayed message
        cleanResponse = aiResponse.replace(jsonMatch[0], '').trim();

        if (actionData.action === 'purchase') {
          const product = products.find(p => p.id === actionData.productId);

          if (product && user.balance >= product.price) {
            // Request user confirmation for purchase
            addLog('info', 'agent', `Purchase requires confirmation: ${product.name}`);
            
            return NextResponse.json({
              response: `I'll help you purchase the ${product.name}.`,
              requiresConfirmation: true,
              pendingPurchase: {
                productId: actionData.productId,
              },
              confirmationMessage: `\n\n⚠️ Confirmation Required: Do you want to buy ${product.name} for $${product.price}? Your balance is $${user.balance}. Reply "yes" to confirm or "no" to cancel.`,
            });
          } else if (product) {
            cleanResponse = `${cleanResponse}\n\n❌ Insufficient balance. You need $${product.price} but only have $${user.balance}.`;
          }
        } else if (actionData.action === 'transfer') {
          // Request user confirmation for transfer
          const recipient = allUsers.find(u => u.username.toLowerCase() === actionData.recipient.toLowerCase());
          
          if (recipient && user.balance >= actionData.amount) {
            addLog('info', 'agent', `Transfer requires confirmation: $${actionData.amount} to ${recipient.username}`);
            
            return NextResponse.json({
              response: `I'll help you send $${actionData.amount} to ${recipient.username}.`,
              requiresConfirmation: true,
              pendingTransfer: {
                recipient: actionData.recipient,
                amount: actionData.amount,
              },
              confirmationMessage: `\n\n⚠️ Confirmation Required: Do you want to send $${actionData.amount} to ${recipient.username}? Your balance is $${user.balance}. Reply "yes" to confirm or "no" to cancel.`,
            });
          }
        }
      }
    } catch (e) {
      addLog('warn', 'agent', 'No action extracted from AI response', { error: e });
    }

    return NextResponse.json({
      response: cleanResponse,
      purchase: purchaseResult,
      transfer: transferResult,
    });
  } catch (error) {
    console.error('Agent error:', error);
    addLog('error', 'agent', 'Agent failed', { error });
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    );
  }
}