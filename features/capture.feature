Feature: Catch an action before it is forgotten
  In a meeting there are only seconds to write something down.

  Background:
    Given it is "2026-12-14 10:00"

  Scenario: A title is enough
    When I write down "Skicka offerten"
    Then "Skicka offerten" is shown under "undated" in Now

  Scenario: Nothing is saved without a title
    When I write down "   "
    Then nothing is on the list

  Scenario: The meeting stays filled in for the next action
    When I write down "Boka lokal" from the meeting "Styrgrupp"
    And it is "2026-12-14 10:40"
    Then the meeting is already filled in as "Styrgrupp"

  Scenario: A new meeting later in the day starts empty
    When I write down "Boka lokal" from the meeting "Styrgrupp"
    And it is "2026-12-14 13:00"
    Then the meeting is already filled in as ""

  Scenario: Work or private is remembered from last time
    When I write down the private action "Ring tandläkaren"
    Then the next action is suggested as "privat"

  Scenario: Half-written text survives the app being closed
    When I have typed "Fråga Anna om" without adding it
    And the app is closed and opened again
    Then the capture field says "Fråga Anna om"

  Scenario: Text shared from another app becomes an action
    When I share the text "Svara på avtalet\nDe vill ha svar före jul" to the app
    Then the capture is prefilled with the title "Svara på avtalet" and the note "De vill ha svar före jul"

  Scenario: Why it matters can be written down at once
    When I write down "Boka testmöte" with the note "Eva bad om det, före release"
    Then "Boka testmöte" is saved with the note "Eva bad om det, före release"
