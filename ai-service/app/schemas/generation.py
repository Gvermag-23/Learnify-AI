from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

SummaryStyle = Literal["short", "detailed", "bullets", "chapter", "beginner", "exam"]
Difficulty = Literal["easy", "medium", "hard", "mixed"]
QuestionFormat = Literal["mcq", "true_false", "mixed"]


class GenerateBase(BaseModel):
    text: str = Field(..., min_length=10, max_length=200_000)


class SummaryRequest(GenerateBase):
    style: SummaryStyle = "short"


class SummaryResponse(BaseModel):
    summary: str
    style: SummaryStyle
    sectionsProcessed: int


class NoteSection(BaseModel):
    heading: str = Field(..., min_length=1)
    points: list[str] = Field(..., min_length=1)


class NotesResponse(BaseModel):
    title: str
    sections: list[NoteSection] = Field(..., min_length=1)


class FlashcardsRequest(GenerateBase):
    count: int = Field(default=10, ge=1, le=30)


class Flashcard(BaseModel):
    front: str = Field(..., min_length=1)
    back: str = Field(..., min_length=1)


class FlashcardsResponse(BaseModel):
    cards: list[Flashcard] = Field(..., min_length=1)


class QuizRequest(GenerateBase):
    difficulty: Difficulty = "medium"
    count: int = Field(default=5, ge=1, le=20)
    format: QuestionFormat = "mcq"
    topics: str = Field(default="", max_length=500)


class QuizQuestion(BaseModel):
    type: Literal["mcq", "true_false", "short_answer"]
    question: str = Field(..., min_length=1)
    options: list[str] = Field(default_factory=list)
    correctAnswer: str = Field(..., min_length=1)
    explanation: str = Field(default="")

    @model_validator(mode="after")
    def validate_answers(self):
        if self.type == "mcq":
            if len(self.options) < 2:
                raise ValueError("MCQ questions need at least 2 options")
            if self.correctAnswer not in self.options:
                raise ValueError("correctAnswer must match one of the options")
        elif self.type == "true_false":
            if self.correctAnswer not in ("True", "False"):
                raise ValueError("true_false correctAnswer must be True or False")
        return self


class QuizResponse(BaseModel):
    title: str
    questions: list[QuizQuestion] = Field(..., min_length=1)
