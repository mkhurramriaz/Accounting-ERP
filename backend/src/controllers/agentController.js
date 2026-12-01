const OpenAI = require('openai');

exports.handleAgentChat = async (req, res) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
        return res.status(503).json({
            success: false,
            message: 'Groq is not configured. Set GROQ_API_KEY in backend/.env and restart the backend.',
        });
    }

    try {
        const { message, context } = req.body;
        
        if (!message) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }

        const ai = new OpenAI({ apiKey, baseURL: 'https://api.groq.com/openai/v1' });
        const response = await ai.chat.completions.create({
            model: 'openai/gpt-oss-20b',
            messages: [
                {
                    role: 'system',
                    content: 'You are an intelligent ERP Agent for Aiappsy-ERP. Be helpful and proactive. Provide professional insights and never claim to have performed an action unless the application confirms it.',
                },
                { role: 'user', content: message },
            ],
            max_completion_tokens: 1024,
        });

        const agentResponseText = response.choices?.[0]?.message?.content?.trim();
        if (!agentResponseText) {
            throw new Error('Groq returned an empty response');
        }

        return res.status(200).json({
            success: true,
            data: agentResponseText,
        });

    } catch (error) {
        console.error('Groq agent request failed:', error.message);
        return res.status(502).json({
            success: false,
            message: 'Groq could not generate a response. Check GROQ_API_KEY and Groq API access, then try again.',
        });
    }
};
