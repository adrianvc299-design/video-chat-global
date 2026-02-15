'use server';
/**
 * @fileOverview This file implements a Genkit flow for assisting administrators with content moderation.
 * It provides an AI tool to review reported user content and profiles, summarizing them and flagging potential violations.
 *
 * - adminContentModerationAid - A function that handles the AI content moderation process.
 * - AdminContentModerationAidInput - The input type for the adminContentModerationAid function.
 * - AdminContentModerationAidOutput - The return type for the adminContentModerationAid function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// Input Schema
const AdminContentModerationAidInputSchema = z.object({
  reportedContentText: z
    .string()
    .describe('The text content reported by a user, e.g., user bio, chat message.'),
  reportedContentMediaUri: z
    .string()
    .optional()
    .describe(
      "Optional: A data URI for an image or video associated with the reported content, if available. Format: 'data:<mimetype>;base64,<encoded_data>'. If an image, it will be used as visual context. If a video, its presence will be noted as general context."
    ),
  contextDetails: z
    .string()
    .optional()
    .describe(
      'Additional context or reasons for the report, provided by the reporting user or system.'
    ),
});
export type AdminContentModerationAidInput = z.infer<
  typeof AdminContentModerationAidInputSchema
>;

// Output Schema
const AdminContentModerationAidOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the reported content.'),
  potentialViolations: z
    .array(z.string())
    .describe('A list of potential community guideline violations identified in the content.'),
  suggestedAction: z
    .enum(['approve', 'warn_user', 'suspend_user', 'block_content', 'review_further'])
    .describe('A suggested moderation action based on the AI assessment.'),
  isFlaggedForReview: z
    .boolean()
    .describe(
      'True if the content requires further human review due to ambiguity or severity, otherwise false.'
    ),
});
export type AdminContentModerationAidOutput = z.infer<
  typeof AdminContentModerationAidOutputSchema
>;

// Prompt definition
const adminModerationAidPrompt = ai.definePrompt({
  name: 'adminModerationAidPrompt',
  input: {schema: AdminContentModerationAidInputSchema},
  output: {schema: AdminContentModerationAidOutputSchema},
  prompt: `You are an AI content moderator for 'RanTok Video Chat'. Your role is to analyze reported user content and profiles to identify potential violations of community guidelines.
Your goal is to provide a summary, list specific potential violations, suggest an appropriate action, and indicate if human review is necessary.

Consider the following reported content and context:

Reported Text Content: "{{{reportedContentText}}}"
{{#if reportedContentMediaUri}}
Reported Media Content: {{media url=reportedContentMediaUri}}
{{/if}}
Additional Context/Reason for Report: "{{{contextDetails}}}"

Based on this information, provide:
1. A concise summary of the content.
2. Any specific potential violations of community guidelines (e.g., hate speech, harassment, sexually explicit content, spam, personal information sharing).
3. A suggested moderation action.
4. Whether this content should be flagged for further human review.

Prioritize user safety and adherence to community standards of RanTok Video Chat.
`,
});

// Flow definition
const adminContentModerationAidFlow = ai.defineFlow(
  {
    name: 'adminContentModerationAidFlow',
    inputSchema: AdminContentModerationAidInputSchema,
    outputSchema: AdminContentModerationAidOutputSchema,
  },
  async input => {
    const {output} = await adminModerationAidPrompt(input);
    return output!;
  }
);

// Wrapper function
export async function adminContentModerationAid(
  input: AdminContentModerationAidInput
): Promise<AdminContentModerationAidOutput> {
  return adminContentModerationAidFlow(input);
}
