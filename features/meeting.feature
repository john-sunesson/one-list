Feature: Everything from one meeting in one place
  Before the next meeting it should take one tap to see what was promised in the last one.

  Background:
    Given it is "2026-12-14 10:00"
    And these actions
      | title         | meeting   | waiting | due        | area   |
      | Skicka budget | Styrgrupp |         | 2026-12-21 | jobb   |
      | Boka lokal    | styrgrupp |         |            | jobb   |
      | Få siffror    | Styrgrupp | Anna    |            | jobb   |
      | Ring Bo       | Veckomöte |         |            | jobb   |
      | Köpa present  | Kalas     |         |            | privat |

  Scenario: Mine and what others owe, whatever the date and however the name was written
    Then the meeting "Styrgrupp" shows "Skicka budget, Boka lokal" under "mine"
    And the meeting "Styrgrupp" shows "Få siffror" under "waiting"

  Scenario: What was finished lately is there too
    When I finish "Skicka budget"
    Then the meeting "Styrgrupp" shows "Boka lokal" under "mine"
    And the meeting "Styrgrupp" shows "Skicka budget" under "done"
    When it is "2027-01-13 10:00"
    Then the meeting "Styrgrupp" shows "Skicka budget" under "done"
    When it is "2027-01-14 10:00"
    Then the meeting "Styrgrupp" shows "" under "done"

  Scenario: The list of meetings says how much is open in each
    When I finish "Ring Bo"
    Then the meetings are "Kalas 1, Veckomöte 0, Styrgrupp 3"
    When I only look at "jobb"
    Then the meetings are "Veckomöte 0, Styrgrupp 3"
